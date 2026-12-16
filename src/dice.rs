use anyhow::{bail, ensure, Context, Result};
use serde::{Deserialize, Serialize};

const MAX_SAFE_REVISION: u64 = 9_007_199_254_740_991;

#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", deny_unknown_fields)]
pub enum Command {
    Start { names: Vec<String> },
    Draw,
    Open,
    Settle,
    Roll,
    Confirm,
    Undo,
    Replay,
    Reset,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", deny_unknown_fields)]
enum Event {
    Draw { player: usize },
    Open,
    Settle,
    Roll { face: u8 },
    Confirm,
    Undo,
}

#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
enum Phase {
    Setup,
    Draw,
    Open,
    Settle,
    Roll,
    Confirm,
    Finished,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
enum Rule {
    Left,
    Free,
    Right,
    Previous,
    Next,
    Neighbor,
    Sabotage,
}

#[derive(Clone, Default, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Game {
    revision: u64,
    names: Vec<String>,
    events: Vec<Event>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct View {
    #[serde(flatten)]
    game: Game,
    phase: Phase,
    order: Vec<usize>,
    finalists: Vec<usize>,
    current: Option<usize>,
    previous: Option<usize>,
    pending: Option<usize>,
    face: Option<u8>,
    rule: Option<Rule>,
    right: Option<usize>,
    can_undo: bool,
}

#[derive(Clone, Copy)]
struct Turn {
    phase: Phase,
    pending: Option<usize>,
    face: Option<u8>,
}

struct Round {
    order: Vec<usize>,
    finalists: Vec<usize>,
    drawn: Vec<bool>,
    turn: Turn,
    undo: Vec<(Turn, usize)>,
}

impl Round {
    fn replay(game: &Game) -> Result<Self> {
        let size = game.names.len();
        ensure!(
            (game.events.len() as u64 + u64::from(size > 0)..=MAX_SAFE_REVISION)
                .contains(&game.revision),
            "Invalid game revision"
        );
        if size > 0 {
            // Seats are the identity: duplicate display names are allowed.
            ensure!(
                size >= 2 && u32::try_from(size).is_ok(),
                "Invalid party size"
            );
            for name in &game.names {
                ensure!(
                    !name.is_empty()
                        && name.trim() == name
                        && !name.chars().any(|c| c.is_ascii_control()),
                    "Invalid participant"
                );
            }
        }
        let mut round = Self {
            order: Vec::new(),
            finalists: Vec::new(),
            drawn: vec![false; size],
            turn: Turn {
                phase: if size == 0 { Phase::Setup } else { Phase::Draw },
                pending: None,
                face: None,
            },
            undo: Vec::new(),
        };
        for &event in &game.events {
            round.apply(event)?;
        }
        Ok(round)
    }

    fn current(&self) -> Option<usize> {
        match self.turn.phase {
            Phase::Setup | Phase::Draw | Phase::Finished => None,
            _ => self.finalists.last().or(self.order.last()).copied(),
        }
    }

    /// Face 4's decider: the person drawn just before the roller in the main round,
    /// or the roller's cyclic predecessor in the original draw order during the finale.
    fn predecessor(&self, seat: usize) -> Option<usize> {
        let index = self.order.iter().position(|&drawn| drawn == seat)?;
        if self.finalists.is_empty() {
            index.checked_sub(1).map(|i| self.order[i])
        } else {
            let count = self.order.len();
            (count > 1).then(|| self.order[(index + count - 1) % count])
        }
    }

    fn rule(&self) -> Option<Rule> {
        match self.turn.face? {
            1 => Some(Rule::Left),
            2 => Some(Rule::Free),
            3 => Some(Rule::Right),
            4 => Some(Rule::Previous),
            5 if self.order.len() == self.drawn.len() => Some(Rule::Neighbor),
            5 => Some(Rule::Next),
            // Sabotage needs two other holders; otherwise fall back to face 2 without rerolling.
            6 if self.order.len() < 3 => Some(Rule::Free),
            6 => Some(Rule::Sabotage),
            _ => None,
        }
    }

    fn apply(&mut self, event: Event) -> Result<()> {
        match (self.turn.phase, event) {
            (Phase::Draw, Event::Draw { player }) => {
                ensure!(self.drawn.get(player) == Some(&false), "Invalid draw");
                self.drawn[player] = true;
                self.undo.clear();
                if self.finalists.is_empty() {
                    self.order.push(player);
                    self.turn.phase = Phase::Open;
                } else {
                    self.finalists.push(player);
                    self.turn.phase = Phase::Roll;
                }
            }
            (Phase::Open, Event::Open) => {
                self.undo.push((self.turn, self.finalists.len()));
                self.turn.phase = if self.order.len() == 1 {
                    Phase::Draw
                } else if self.turn.pending.is_some() {
                    Phase::Settle
                } else {
                    Phase::Roll
                };
            }
            (Phase::Settle, Event::Settle) => {
                self.undo.push((self.turn, self.finalists.len()));
                self.turn.pending = None;
                self.turn.phase = Phase::Roll;
            }
            (Phase::Roll, Event::Roll { face }) if (1..=6).contains(&face) => {
                self.undo.clear();
                self.turn.face = Some(face);
                self.turn.phase = Phase::Confirm;
            }
            (Phase::Confirm, Event::Confirm) => {
                self.undo.push((self.turn, self.finalists.len()));
                if self.rule() == Some(Rule::Next) {
                    self.turn.pending = self.current();
                }
                self.turn.face = None;
                self.turn.phase =
                    if self.order.len() == self.drawn.len() && self.finalists.is_empty() {
                        let first = self.order[0];
                        self.finalists.push(first);
                        self.drawn.fill(false);
                        self.drawn[first] = true;
                        Phase::Roll
                    } else if self.finalists.len() == self.drawn.len().min(3) {
                        Phase::Finished
                    } else {
                        Phase::Draw
                    };
            }
            (_, Event::Undo) => {
                let (turn, finalist_count) = self.undo.pop().context("Nothing to undo")?;
                self.turn = turn;
                if self.finalists.len() > finalist_count {
                    self.finalists.truncate(finalist_count);
                    self.drawn.fill(true);
                }
            }
            _ => bail!("Invalid game action"),
        }
        Ok(())
    }

    fn view(self, game: &Game) -> View {
        let current = self.current();
        let previous = current.and_then(|seat| self.predecessor(seat));
        let rule = self.rule();
        let right = current
            .filter(|_| rule == Some(Rule::Neighbor))
            .map(|seat| (seat + 1) % self.drawn.len());
        View {
            game: game.clone(),
            phase: self.turn.phase,
            order: self.order,
            finalists: self.finalists,
            current,
            previous,
            pending: self.turn.pending,
            face: self.turn.face,
            rule,
            right,
            can_undo: !self.undo.is_empty(),
        }
    }
}

impl Game {
    pub fn revision(&self) -> u64 {
        self.revision
    }

    pub fn view(&self) -> Result<View> {
        Ok(Round::replay(self)?.view(self))
    }

    pub fn execute(&mut self, command: Command) -> Result<View> {
        self.play(command, secure_word)
    }

    fn play(&mut self, command: Command, entropy: impl FnMut() -> Result<u32>) -> Result<View> {
        ensure!(self.revision < MAX_SAFE_REVISION, "Revision overflow");
        let revision = self.revision + 1;
        let mut round = Round::replay(self)?;
        let event = match command {
            Command::Start { names } => {
                ensure!(
                    round.turn.phase == Phase::Setup && !names.is_empty(),
                    "Invalid start"
                );
                let game = Game {
                    revision,
                    names: names
                        .into_iter()
                        .map(|name| name.trim().to_owned())
                        .collect(),
                    events: Vec::new(),
                };
                let view = game.view()?;
                *self = game;
                return Ok(view);
            }
            Command::Replay => {
                // Same seats, brand-new session: no draws, finalists, pending swap or undo.
                ensure!(round.turn.phase != Phase::Setup, "Nothing to replay");
                self.events.clear();
                self.revision = revision;
                return self.view();
            }
            Command::Reset => {
                *self = Game {
                    revision,
                    ..Game::default()
                };
                return self.view();
            }
            Command::Draw => {
                ensure!(round.turn.phase == Phase::Draw, "Cannot draw now");
                let mut available = (0..self.names.len()).filter(|&id| !round.drawn[id]);
                let index = sample(available.clone().count(), entropy)?;
                Event::Draw {
                    player: available.nth(index).context("No available seats")?,
                }
            }
            Command::Open => Event::Open,
            Command::Settle => Event::Settle,
            Command::Roll => {
                ensure!(round.turn.phase == Phase::Roll, "Cannot roll now");
                Event::Roll {
                    face: sample(6, entropy)? as u8 + 1,
                }
            }
            Command::Confirm => Event::Confirm,
            Command::Undo => Event::Undo,
        };
        round.apply(event)?;
        self.events.push(event);
        self.revision = revision;
        Ok(round.view(self))
    }
}

fn sample(count: usize, mut entropy: impl FnMut() -> Result<u32>) -> Result<usize> {
    let count = u32::try_from(count)?;
    ensure!(count > 0, "Empty draw pool");
    let range = 1u64 << 32;
    let limit = range - range % u64::from(count);
    loop {
        let word = entropy()?;
        if u64::from(word) < limit {
            return Ok((word % count) as usize);
        }
    }
}

#[cfg(unix)]
fn secure_word() -> Result<u32> {
    use std::{fs::File, io::Read};
    let mut bytes = [0; 4];
    File::open("/dev/urandom")?.read_exact(&mut bytes)?;
    Ok(u32::from_ne_bytes(bytes))
}

#[cfg(windows)]
fn secure_word() -> Result<u32> {
    #[link(name = "bcrypt")]
    extern "system" {
        fn BCryptGenRandom(
            algorithm: *mut std::ffi::c_void,
            bytes: *mut u8,
            size: u32,
            flags: u32,
        ) -> i32;
    }
    const BCRYPT_USE_SYSTEM_PREFERRED_RNG: u32 = 2;
    let mut bytes = [0; 4];
    let status = unsafe {
        BCryptGenRandom(
            std::ptr::null_mut(),
            bytes.as_mut_ptr(),
            4,
            BCRYPT_USE_SYSTEM_PREFERRED_RNG,
        )
    };
    ensure!(status == 0, "System entropy unavailable");
    Ok(u32::from_ne_bytes(bytes))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;
    use Command::*;

    fn party(size: usize) -> Game {
        let mut game = Game::default();
        let names = (0..size).map(|id| format!("Player {id}")).collect();
        game.execute(Start { names }).unwrap();
        game
    }

    #[test]
    fn rejects_invalid_rosters_and_commands_without_mutation() {
        let mut game = Game::default();
        for names in [vec![], vec!["A"], vec!["A", " "], vec!["A", "B\nC"]] {
            assert!(game
                .execute(Start {
                    names: names.into_iter().map(String::from).collect()
                })
                .is_err());
        }
        assert_eq!(game.revision(), 0);
        let mut game = party(2);
        for command in [
            Start {
                names: vec!["A".into(), "B".into()],
            },
            Roll,
            Open,
            Undo,
            Confirm,
            Settle,
        ] {
            assert!(game.execute(command).is_err());
        }
        assert_eq!(game.revision(), 1);
        assert_eq!(game.execute(Reset).unwrap().phase, Phase::Setup);
        assert_eq!(game.revision(), 2);
    }

    #[test]
    fn pending_exchange_blocks_the_roll_and_undo_never_changes_chance() {
        let mut game = party(3);
        game.execute(Draw).unwrap();
        assert_eq!(game.execute(Open).unwrap().phase, Phase::Draw);
        let second = game.execute(Draw).unwrap().current;
        game.execute(Open).unwrap();
        game.play(Roll, || Ok(4)).unwrap();
        assert!(game.execute(Undo).is_err());
        assert_eq!(game.execute(Confirm).unwrap().pending, second);
        let replay = game.execute(Undo).unwrap();
        assert_eq!(replay.rule, Some(Rule::Next));
        assert!(game.execute(Roll).is_err());
        game.execute(Confirm).unwrap();
        game.execute(Draw).unwrap();
        let opened = game.execute(Open).unwrap();
        assert_eq!(opened.phase, Phase::Settle);
        assert_eq!(opened.pending, second);
        assert!(game.execute(Roll).is_err());
        assert_eq!(game.execute(Settle).unwrap().pending, None);
        assert_eq!(game.execute(Undo).unwrap().pending, second);
        assert_eq!(game.execute(Undo).unwrap().phase, Phase::Open);
        assert!(game.execute(Undo).is_err());
        game.execute(Open).unwrap();
        game.execute(Settle).unwrap();
        let rolled = game.play(Roll, || Ok(4)).unwrap();
        assert_eq!(rolled.rule, Some(Rule::Neighbor));
        assert_eq!(rolled.right, rolled.current.map(|i| (i + 1) % 3));
    }

    #[test]
    fn all_group_sizes_complete_with_distinct_draws_and_replayable_finale() {
        for size in 2..=20 {
            let mut game = party(size);
            for _ in 0..size {
                game.execute(Draw).unwrap();
                let opened = game.execute(Open).unwrap();
                if opened.order.len() == 1 {
                    continue;
                }
                let roll = game.play(Roll, || Ok(5)).unwrap();
                assert_eq!(
                    roll.rule,
                    Some(if opened.order.len() == 2 {
                        Rule::Free
                    } else {
                        Rule::Sabotage
                    })
                );
                game.execute(Confirm).unwrap();
            }
            let finale = game.view().unwrap();
            assert_eq!(finale.current, finale.order.first().copied());
            assert_eq!(finale.previous, finale.order.last().copied());
            for turn in 0..size.min(3) {
                if turn > 0 {
                    game.execute(Draw).unwrap();
                }
                let face = game.play(Roll, || Ok(4)).unwrap();
                assert_eq!(face.rule, Some(Rule::Neighbor));
                game.execute(Confirm).unwrap();
            }
            let recovered: Game =
                serde_json::from_slice(&serde_json::to_vec(&game).unwrap()).unwrap();
            let view = recovered.view().unwrap();
            assert_eq!(view.phase, Phase::Finished);
            assert_eq!(view.order.iter().collect::<HashSet<_>>().len(), size);
            assert_eq!(
                view.finalists.iter().collect::<HashSet<_>>().len(),
                size.min(3)
            );
            assert_eq!(game.execute(Undo).unwrap().phase, Phase::Confirm);
            assert!(game.execute(Roll).is_err());
        }
    }

    #[test]
    fn undo_distinguishes_last_main_and_first_finale_confirmations() {
        let mut game = party(2);
        for command in [Draw, Open, Draw, Open, Roll, Confirm] {
            game.execute(command).unwrap();
        }
        let last_main = game.execute(Undo).unwrap();
        assert!(last_main.finalists.is_empty());
        let first = game.execute(Confirm).unwrap().current;
        game.execute(Roll).unwrap();
        game.execute(Confirm).unwrap();
        let finale = game.execute(Undo).unwrap();
        assert_eq!(finale.current, first);
        assert_eq!(finale.finalists.len(), 1);
    }

    #[test]
    fn replay_rejects_duplicate_seats_invalid_dice_and_stale_revisions() {
        let mut game = party(2);
        game.revision = 8;
        game.events = vec![
            Event::Draw { player: 0 },
            Event::Open,
            Event::Draw { player: 0 },
        ];
        assert!(game.view().is_err());
        game.events[2] = Event::Draw { player: 1 };
        game.events.push(Event::Open);
        game.events.push(Event::Roll { face: 7 });
        assert!(game.view().is_err());
        game.events.pop();
        game.revision = 4;
        assert!(game.view().is_err());
    }

    #[test]
    fn every_face_uses_the_turn_order_with_two_holders_and_an_unopened_gift() {
        let mut game = party(3);
        game.play(Draw, || Ok(2)).unwrap();
        game.execute(Open).unwrap();
        game.play(Draw, || Ok(1)).unwrap();
        game.execute(Open).unwrap();
        let rules = [
            Rule::Left,
            Rule::Free,
            Rule::Right,
            Rule::Previous,
            Rule::Next,
            Rule::Free,
        ];
        for (index, rule) in rules.into_iter().enumerate() {
            let view = game.clone().play(Roll, || Ok(index as u32)).unwrap();
            assert_eq!(view.previous, Some(2));
            assert_eq!(view.current, Some(1));
            assert_eq!(view.rule, Some(rule));
        }
    }

    #[test]
    fn face_four_uses_the_previous_opener_then_the_cyclic_draw_order_in_the_finale() {
        let mut game = party(4);
        let draw = |game: &mut Game, seat: usize| {
            let round = Round::replay(game).unwrap();
            let used: Vec<usize> = if round.finalists.is_empty() {
                round.order.clone()
            } else {
                round.finalists.clone()
            };
            let pool: Vec<usize> = (0..4).filter(|s| !used.contains(s)).collect();
            let index = pool.iter().position(|&s| s == seat).unwrap() as u32;
            game.play(Draw, || Ok(index)).unwrap();
        };
        let draws = [2, 0, 3, 1];
        for (turn, &seat) in draws.iter().enumerate() {
            draw(&mut game, seat);
            game.execute(Open).unwrap();
            if turn == 0 {
                continue;
            }
            let view = game.play(Roll, || Ok(3)).unwrap();
            assert_eq!(view.rule, Some(Rule::Previous));
            assert_eq!(view.previous, Some(draws[turn - 1]));
            game.execute(Confirm).unwrap();
        }
        assert_eq!(game.play(Roll, || Ok(3)).unwrap().previous, Some(1));
        game.execute(Confirm).unwrap();
        draw(&mut game, 1);
        assert_eq!(game.play(Roll, || Ok(3)).unwrap().previous, Some(3));
        game.execute(Confirm).unwrap();
        draw(&mut game, 0);
        assert_eq!(game.play(Roll, || Ok(3)).unwrap().previous, Some(2));
    }

    #[test]
    fn duplicate_names_are_distinct_seats() {
        let mut game = Game::default();
        let names = vec!["Thomas".into(), "thomas".into(), " Thomas ".into()];
        assert_eq!(game.execute(Start { names }).unwrap().phase, Phase::Draw);
        for _ in 0..40 {
            let phase = game.view().unwrap().phase;
            let command = match phase {
                Phase::Draw => Draw,
                Phase::Open => Open,
                Phase::Settle => Settle,
                Phase::Roll => Roll,
                Phase::Confirm => Confirm,
                _ => break,
            };
            game.execute(command).unwrap();
        }
        let view = game.view().unwrap();
        assert_eq!(view.phase, Phase::Finished);
        assert_eq!(view.order.iter().collect::<HashSet<_>>().len(), 3);
    }

    #[test]
    fn replay_keeps_the_seats_and_starts_a_fresh_session() {
        let mut game = party(3);
        assert!(Game::default().execute(Replay).is_err());
        game.execute(Draw).unwrap();
        game.execute(Open).unwrap();
        game.execute(Draw).unwrap();
        game.execute(Open).unwrap();
        game.play(Roll, || Ok(4)).unwrap();
        game.execute(Confirm).unwrap();
        assert!(game.view().unwrap().pending.is_some());
        let before = game.revision();
        let view = game.execute(Replay).unwrap();
        assert_eq!(game.revision(), before + 1);
        assert_eq!(game.names.len(), 3);
        assert!(game.events.is_empty());
        assert_eq!(view.phase, Phase::Draw);
        assert!(view.order.is_empty() && view.finalists.is_empty());
        assert_eq!(
            (view.pending, view.face, view.can_undo),
            (None, None, false)
        );
        assert!(game.execute(Undo).is_err());
    }

    /// Replays tests/fixtures/dice-parity.json, generated from the JS engine by
    /// scripts/dice-parity.mjs, and requires identical projections, errors and
    /// entropy consumption at every step.
    #[test]
    fn matches_the_javascript_engine_on_the_shared_parity_fixture() {
        let fixture: serde_json::Value =
            serde_json::from_str(include_str!("../tests/fixtures/dice-parity.json")).unwrap();
        let scenarios = fixture["scenarios"].as_array().unwrap();
        assert!(!scenarios.is_empty());
        for scenario in scenarios {
            let mut game = Game::default();
            for step in scenario["steps"].as_array().unwrap() {
                let command: Command = serde_json::from_value(step["command"].clone()).unwrap();
                let mut words = step["words"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|w| w.as_u64().unwrap() as u32)
                    .collect::<Vec<_>>()
                    .into_iter();
                let before = serde_json::to_value(&game).unwrap();
                let result = game.play(command, || words.next().context("entropy exhausted"));
                if step["error"] == true {
                    assert!(result.is_err(), "{step}");
                    assert_eq!(serde_json::to_value(&game).unwrap(), before);
                    continue;
                }
                let mut view = serde_json::to_value(result.unwrap()).unwrap();
                assert_eq!(words.next(), None, "unused entropy at {step}");
                let object = view.as_object_mut().unwrap();
                object.remove("names");
                let events = object.remove("events").unwrap();
                object.insert("events".into(), events.as_array().unwrap().len().into());
                assert_eq!(view, step["view"]);
            }
            assert_eq!(
                serde_json::to_value(game.view().unwrap()).unwrap(),
                scenario["final"]
            );
        }
    }

    #[test]
    fn entropy_rejects_the_incomplete_interval_and_propagates_errors() {
        let mut words = [u32::MAX, u32::MAX - 3, 5].into_iter();
        assert_eq!(sample(6, || Ok(words.next().unwrap())).unwrap(), 5);
        let mut game = party(2);
        assert!(game.play(Draw, || anyhow::bail!("no entropy")).is_err());
        assert!(game.view().unwrap().order.is_empty());
    }
}
