//! `elf-me`: turn any photo into a printable Christmas elf cutout.

mod dice;
mod game_store;
mod studio;
mod workspace;

use anyhow::Result;
use clap::{Parser, Subcommand};
use std::path::PathBuf;

#[derive(Parser)]
#[command(
    name = "elf-me",
    version,
    about = "Turn any photo into a printable elf cutout"
)]
struct Cli {
    /// Workspace folder (default: ./workspace, then the user data folder)
    #[arg(long, global = true)]
    workspace: Option<PathBuf>,
    #[command(subcommand)]
    command: Option<Commands>,
}

#[derive(Subcommand)]
enum Commands {
    /// Open the desktop studio (default)
    Studio,
    /// Add a photo to the inbox from the clipboard, or from a file
    Grab {
        /// Image file to use instead of the clipboard
        #[arg(long)]
        file: Option<PathBuf>,
        /// Name for the person (or pet) in the photo
        #[arg(long)]
        label: Option<String>,
        /// Square crop around the head and hair: x,y,size (pixels)
        #[arg(long)]
        crop: Option<String>,
    },
    /// Print inbox and sheet items as JSON
    Status,
}

fn main() -> Result<()> {
    let cli = Cli::parse();
    let ws = workspace::resolve(cli.workspace);

    match cli.command.unwrap_or(Commands::Studio) {
        Commands::Studio => studio::run(ws),
        Commands::Grab { file, label, crop } => {
            let path = workspace::grab(&ws, file.as_deref(), label.as_deref(), crop.as_deref())?;
            println!("{}", path.display());
            Ok(())
        }
        Commands::Status => {
            workspace::ensure_dirs(&ws)?;
            println!(
                "{}",
                serde_json::to_string_pretty(&workspace::status(&ws)?)?
            );
            Ok(())
        }
    }
}
