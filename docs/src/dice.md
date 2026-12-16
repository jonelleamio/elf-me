# Dice of Destiny

Gather **two or more people** in a circle with one wrapped gift per person in the middle. One host runs the game on a shared screen. Take as long as you like. Everyone keeps the gift they're holding at the end.

![Dice of Destiny in the Elf-Me studio](images/party.png)

## Set the seats

Open **Dice of Destiny** and enter **one name per line**. Start with any person, then add the person on their right. Keep going to the right until everyone's listed. People can share a first name: the game tells them apart by seat number, for example "Thomas (#2)" and "Thomas (#5)". To change seats, move the lines before you select **Start game**.

**Seats** decide left and right. The last name connects back to the first. **Draws** decide who opens next. Each person gets drawn once in the main round.

## Open gifts

1. Draw the first person. They open a gift and **skip the roll**.
2. Draw the next person. They open a gift. If the screen calls for a pending exchange, swap gifts now.
3. That person rolls. Follow the instruction with the real gifts, then confirm. Keep drawing until everyone has opened a gift.

Only people **already holding a gift** take part in an exchange or rotation. Skip unopened seats when passing gifts. With just two holders, both directions produce the same swap.

| Roll | What to do |
| --- | --- |
| 1 · Left | All holders pass their gift one place left at the same time. |
| 2 · Free exchange | The roller chooses another holder and swaps with them. |
| 3 · Right | All holders pass their gift one place right at the same time. |
| 4 · Previous player's choice | The person drawn just before the roller decides whether to swap their gift with the roller or refuse. |
| 5 · Next player | Wait for the next person to open a gift, then swap with them **before they roll**. On the last main turn and throughout the finale, swap immediately with the person on the right instead. |
| 6 · Sabotage | The roller picks two other holders to swap with each other. With fewer than three holders, the six stays on the die and the roller makes a free exchange instead (roll 2), without rerolling. |

For example, Jo rolls a five and Sam is drawn next. Sam opens a gift, hands it to Jo and takes Jo's gift. Sam now rolls, even if this is the last main turn.

## Santa's Last Chance

The first opener rolls first. For a four in the finale, the previous player is the roller's predecessor in the original draw order: the last opener for the first opener, otherwise whoever opened just before the roller. Then draw two different people from the rest of the group, one at a time, for one roll each. In a two-person game only the other player rolls after the first opener. Nobody opens another gift.

After the final instruction, the gifts are yours to keep.

## Run the game at your pace

Use **Party mode** for a shared display. **Sound** is on by default: wheel ticks, dice rattles, sleigh bells and fanfares start with your first press. Press **Sound** to turn it off; the app remembers your choice. To spin, press **Spin the wheel**: a power bar rises and falls while the 3D elf beside the wheel reaches up and grips the rim high on its right, then press **Push!**. The elf pulls the rim down with that strength, the way a person spins a wheel, and lets go at full speed (a harder push spins longer and for more laps, about 12 to 18 seconds). The wheel turns clockwise and slows down smoothly like a real wheel, ticking softer and further apart, and the elf cheers when it stops. The strength only changes the show: who is picked is drawn at random when you press Push!. To roll, press **Roll the die**: the die tumbles in the air for as long as you like while everyone shouts, then press **Stop!**. The result is drawn at random at that moment (your timing can't pick it), and the die bounces, tumbles, teeters on an edge and lands on it. In Calm mode a single press rolls. When only one person is left to draw, they're called without a spin. Santa's Last Chance opens with a short sleigh flight, and the end of the game gets fireworks. None of it blocks the game: the next button is usable throughout. **Calm mode**, or your system's reduced-motion setting, skips all motion and sound. Check **History** if someone missed an announcement.

**Undo** can back up a confirmation of a gift opening, pending exchange or roll instruction. A draw or roll locks in its result. If you already passed gifts, keep track of the physical swap yourself so you don't repeat it by accident.

## Resume or reset

Reopen the game on the same device in the same workspace or browser profile to resume. The desktop app saves names and history in `workspace/.dice/game.json`. The browser demo uses local site storage (IndexedDB). Clearing site data removes the browser game.

Select **New game** (or **Play again** at the end) and choose:

- **Same people** keeps the names in the same seats and starts a fresh game: no draws, finalists, pending swaps or undo carry over.
- **New people** clears the names and history before handing the device to another group. If the screen gets out of sync, see [Recover a game](troubleshooting.md#recover-a-game).

The desktop game works offline from the first launch. For offline browser play, open the demo online first so the browser can cache the app. Offline reload needs a service worker, available on HTTPS or localhost, and enough free site storage. Each published version is cached as one complete set of files. A new version downloads in the background and takes over once every demo tab is closed, so open tabs never mix two versions.
