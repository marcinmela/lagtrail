//! Command-line version of MyNetDiag. Commands arrive from S08 (`mynetdiag scan`).
//!
//! For now it only prints a localized message, which shows that Rust code uses the
//! same Fluent files as the UI (`locales/<code>/cli.ftl`).

use fluent_bundle::FluentArgs;
use mynetdiag_i18n::{Catalog, Localizer, negotiate};

fn main() {
    let catalog = Catalog::builtin().expect("embedded languages.toml is valid");
    // MYNETDIAG_LANG overrides the system language (e.g. MYNETDIAG_LANG=pl).
    let requested: Vec<String> = std::env::var("MYNETDIAG_LANG")
        .ok()
        .into_iter()
        .chain(sys_locale::get_locales())
        .collect();
    let mut available = catalog.codes();
    available.extend(
        catalog
            .languages
            .iter()
            .filter(|l| l.pseudo_of.is_some())
            .map(|l| l.code.as_str()),
    );
    let language = negotiate(&requested, &available, &catalog.default_language);
    let l10n = Localizer::new(&catalog, &language);

    let mut args = FluentArgs::new();
    args.set("version", env!("CARGO_PKG_VERSION"));
    println!("{}", l10n.format("cli-not-implemented", Some(&args)));
}
