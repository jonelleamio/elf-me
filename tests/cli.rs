use image::{DynamicImage, GenericImageView};
use std::{
    fs,
    path::{Path, PathBuf},
    process::{Command, Output},
};

struct Sandbox(PathBuf);

impl Sandbox {
    fn new(name: &str) -> Self {
        let dir = std::env::temp_dir().join(format!("elf-me-cli-{name}-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        Self(dir)
    }

    fn workspace(&self) -> PathBuf {
        self.0.join("workspace")
    }

    fn photo(&self, width: u32, height: u32) -> PathBuf {
        let path = self.0.join("photo.png");
        DynamicImage::new_rgba8(width, height).save(&path).unwrap();
        path
    }

    fn run(&self, args: &[&str]) -> Output {
        Command::new(env!("CARGO_BIN_EXE_elf-me"))
            .arg("--workspace")
            .arg(self.workspace())
            .args(args)
            .output()
            .unwrap()
    }
}

impl Drop for Sandbox {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn stdout(output: &Output) -> String {
    String::from_utf8_lossy(&output.stdout).trim().to_string()
}

fn stderr(output: &Output) -> String {
    String::from_utf8_lossy(&output.stderr).into_owned()
}

fn path_arg(path: &Path) -> &str {
    path.to_str().unwrap()
}

#[test]
fn grab_file_prints_the_inbox_path() {
    let sandbox = Sandbox::new("grab");
    let photo = sandbox.photo(10, 8);
    let output = sandbox.run(&["grab", "--file", path_arg(&photo), "--label", "Sam"]);
    assert!(output.status.success(), "{}", stderr(&output));

    let saved = PathBuf::from(stdout(&output));
    assert_eq!(
        saved.parent(),
        Some(sandbox.workspace().join("inbox").as_path())
    );
    assert!(saved
        .file_name()
        .unwrap()
        .to_string_lossy()
        .starts_with("sam"));
    assert_eq!(image::open(&saved).unwrap().dimensions(), (10, 8));
}

#[test]
fn grab_crop_makes_a_square() {
    let sandbox = Sandbox::new("crop");
    let photo = sandbox.photo(10, 8);
    let output = sandbox.run(&["grab", "--file", path_arg(&photo), "--crop", "2,1,5"]);
    assert!(output.status.success(), "{}", stderr(&output));
    let saved = PathBuf::from(stdout(&output));
    assert_eq!(image::open(saved).unwrap().dimensions(), (5, 5));
}

#[test]
fn status_lists_grabbed_photos_as_json() {
    let sandbox = Sandbox::new("status");
    let empty = sandbox.run(&["status"]);
    assert!(empty.status.success(), "{}", stderr(&empty));
    let json: serde_json::Value = serde_json::from_str(&stdout(&empty)).unwrap();
    assert_eq!(json["inbox"].as_array().unwrap().len(), 0);
    assert_eq!(json["planche"].as_array().unwrap().len(), 0);

    let photo = sandbox.photo(6, 4);
    sandbox.run(&["grab", "--file", path_arg(&photo), "--label", "Zoé"]);
    let json: serde_json::Value = serde_json::from_str(&stdout(&sandbox.run(&["status"]))).unwrap();
    let inbox = json["inbox"].as_array().unwrap();
    assert_eq!(inbox.len(), 1);
    assert_eq!(inbox[0]["width"], 6);
    assert_eq!(inbox[0]["height"], 4);
}

#[cfg(unix)]
#[test]
fn status_excludes_symlinked_photos() {
    use std::os::unix::fs::symlink;

    let sandbox = Sandbox::new("status-symlink");
    fs::create_dir_all(sandbox.workspace().join("inbox")).unwrap();
    let outside = sandbox.photo(6, 4);
    symlink(
        &outside,
        sandbox.workspace().join("inbox").join("photo.png"),
    )
    .unwrap();

    let json: serde_json::Value = serde_json::from_str(&stdout(&sandbox.run(&["status"]))).unwrap();
    assert!(json["inbox"].as_array().unwrap().is_empty());
}

#[test]
fn grab_fails_on_a_missing_file() {
    let sandbox = Sandbox::new("missing");
    let output = sandbox.run(&["grab", "--file", "does-not-exist.png"]);
    assert!(!output.status.success());
    assert!(stderr(&output).contains("Failed to open image file"));
}

#[test]
fn grab_fails_on_a_bad_crop() {
    let sandbox = Sandbox::new("bad-crop");
    let photo = sandbox.photo(4, 4);
    let output = sandbox.run(&["grab", "--file", path_arg(&photo), "--crop", "1,2"]);
    assert!(!output.status.success());
    assert!(stderr(&output).contains("Expected x,y,size"));
}
