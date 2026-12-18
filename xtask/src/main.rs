//! Developer tasks: `cargo xtask <command>` (alias in `.cargo/config.toml`).

use std::path::{Path, PathBuf};
use std::process::ExitCode;

mod i18n;
mod release;

const USAGE: &str = "\
Usage:
  cargo xtask i18n new <code>             Create locales/<code>/ from the English files
  cargo xtask i18n check [--pack <dir>]…  Check all translations (and optional translation packs)
{release}
Options:
  --locales <dir>   Use another locales folder (default: <repo>/locales)
";

fn usage() -> String {
    USAGE.replace("{release}", release::USAGE)
}

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match run(&args) {
        Ok(code) => code,
        Err(message) => {
            eprintln!("error: {message}\n\n{}", usage());
            ExitCode::from(2)
        }
    }
}

fn run(args: &[String]) -> Result<ExitCode, String> {
    let root = repo_root();
    // Release helpers (S25, ADR 028) parse their own options.
    if args.first().map(String::as_str) == Some("release") {
        let rest: Vec<&str> = args[1..].iter().map(String::as_str).collect();
        release::run(&rest, &root)?;
        return Ok(ExitCode::SUCCESS);
    }
    let mut locales = root.join("locales");
    let mut packs = Vec::new();
    let mut positional = Vec::new();

    let mut iter = args.iter();
    while let Some(arg) = iter.next() {
        match arg.as_str() {
            "--locales" => locales = PathBuf::from(value(&mut iter, arg)?),
            "--pack" => packs.push(PathBuf::from(value(&mut iter, arg)?)),
            "-h" | "--help" => {
                print!("{}", usage());
                return Ok(ExitCode::SUCCESS);
            }
            other if other.starts_with('-') => return Err(format!("unknown option {other}")),
            other => positional.push(other),
        }
    }

    match positional.as_slice() {
        ["i18n", "new", code] => {
            let created = i18n::new_language(&locales, code)?;
            println!(
                "Created {} files in {}:",
                created.len(),
                locales.join(code).display()
            );
            for file in &created {
                println!("  {}", file.display());
            }
            println!(
                "\nNext steps (docs/TRANSLATING.md):\n\
                 1. Add the language to {}:\n\n\
                 [[language]]\n\
                 code = \"{code}\"\n\
                 name = \"<the language's own name, e.g. Deutsch>\"\n\n\
                 2. Translate the messages; untranslated ones fall back to English.\n\
                 3. Run `cargo xtask i18n check`.",
                locales.join("languages.toml").display()
            );
            Ok(ExitCode::SUCCESS)
        }
        ["i18n", "check"] => {
            let report = i18n::check(&root, &locales, &packs);
            report.print();
            Ok(if report.errors.is_empty() {
                ExitCode::SUCCESS
            } else {
                ExitCode::FAILURE
            })
        }
        _ => Err("unknown command".to_owned()),
    }
}

fn value<'a>(iter: &mut impl Iterator<Item = &'a String>, option: &str) -> Result<&'a str, String> {
    iter.next()
        .map(String::as_str)
        .ok_or_else(|| format!("{option} needs a value"))
}

fn repo_root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .expect("xtask lives inside the repository")
        .to_path_buf()
}
