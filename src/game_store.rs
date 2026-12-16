use crate::dice::{Command, Game, View};
use anyhow::{ensure, Context, Result};
use std::fs::{self, File};
use std::io::{ErrorKind, Write};
use std::path::Path;

fn validate_file(path: &Path) -> Result<()> {
    match path.symlink_metadata() {
        Ok(metadata) => ensure!(metadata.is_file(), "Invalid game storage file"),
        Err(error) if error.kind() == ErrorKind::NotFound => (),
        Err(error) => return Err(error).context("Cannot inspect game storage"),
    }
    Ok(())
}

pub fn access(workspace: &Path, change: Option<(u64, Command)>) -> Result<View> {
    let dir = workspace.join(".dice");
    fs::create_dir_all(&dir).context("Cannot create game folder")?;
    ensure!(dir.symlink_metadata()?.is_dir(), "Invalid game folder");
    let lock_path = dir.join("lock");
    validate_file(&lock_path)?;
    let lock = File::options()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(lock_path)?;
    lock.lock().context("Cannot lock game")?;
    let path = dir.join("game.json");
    validate_file(&path)?;
    let mut game: Game = match fs::read(&path) {
        Ok(bytes) => serde_json::from_slice(&bytes).context("Invalid game file")?,
        Err(error) if error.kind() == ErrorKind::NotFound => Game::default(),
        Err(error) => return Err(error).context("Cannot read game"),
    };
    let Some((revision, command)) = change else {
        return game.view();
    };
    ensure!(game.revision() == revision, "Stale game revision");
    let view = game.execute(command)?;
    let temp = dir.join("game.tmp");
    if let Err(error) = fs::remove_file(&temp) {
        if error.kind() != ErrorKind::NotFound {
            return Err(error).context("Cannot clean interrupted save");
        }
    }
    let mut file = File::create_new(&temp)?;
    file.write_all(&serde_json::to_vec(&game)?)?;
    file.sync_all()?;
    drop(file);
    fs::rename(temp, path).context("Cannot commit game")?;
    #[cfg(unix)]
    File::open(dir)?.sync_all()?;
    Ok(view)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::thread;

    #[cfg(unix)]
    #[test]
    fn refuses_redirected_game_files() {
        let root = std::env::temp_dir().join(format!("dice-links-{}", std::process::id()));
        let dir = root.join(".dice");
        fs::create_dir_all(&dir).unwrap();
        for filename in ["lock", "game.json"] {
            let path = dir.join(filename);
            std::os::unix::fs::symlink(root.join("absent"), &path).unwrap();
            assert!(access(&root, None).is_err());
            assert!(!root.join("absent").exists());
            fs::remove_file(path).unwrap();
        }
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn only_one_writer_advances_and_restart_replays_the_same_draw() {
        let root = std::env::temp_dir().join(format!("dice-{}", std::process::id()));
        let start = Command::Start {
            names: vec!["A".into(), "B".into()],
        };
        assert_eq!(
            serde_json::to_value(access(&root, None).unwrap()).unwrap()["revision"],
            0
        );
        access(&root, Some((0, start))).unwrap();
        let outcomes = thread::scope(|scope| {
            let draw = || access(&root, Some((1, Command::Draw)));
            let first = scope.spawn(draw);
            let second = scope.spawn(draw);
            [first.join().unwrap(), second.join().unwrap()]
        });
        assert_eq!(outcomes.iter().filter(|result| result.is_ok()).count(), 1);
        let committed = outcomes.into_iter().find_map(Result::ok).unwrap();
        let dir = root.join(".dice");
        fs::write(dir.join("game.tmp"), b"{").unwrap();
        let saved = access(&root, None).unwrap();
        assert_eq!(
            serde_json::to_value(saved).unwrap(),
            serde_json::to_value(committed).unwrap()
        );
        access(&root, Some((2, Command::Open))).unwrap();
        fs::write(dir.join("game.json"), b"{").unwrap();
        assert!(access(&root, None).is_err());
        assert_eq!(fs::read(dir.join("game.json")).unwrap(), b"{");
        fs::remove_dir_all(root).unwrap();
    }
}
