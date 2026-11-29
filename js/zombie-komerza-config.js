/* Public storefront config only — never put the merchant API key here. */
window.ZOMBIE_KOMERZA = {
  storeId: "cd10dc46-451a-4874-af2a-d8eb3a67c19c",
  storeUrl: "zombie",
  dashboardUrl: "https://zombie.mykomerza.com/dashboard",
  setupUrl: "https://zombie-setup.vercel.app/",
  discordUrl: "https://discord.gg/5cgbDGFmUy",
  ugcBase: "https://ugc.komerza.com",
  /* Local front GFX for homepage + /store category tiles (exact art) */
  categoryGfx: {
    fortnite: "/images/front-fortnite.jpg?v=front1",
    "hwid-spoofers": "/images/front-hwid.jpg?v=front1",
    "hwid-spoofer": "/images/front-hwid.jpg?v=front1",
    rust: "/images/front-rust.jpg?v=front1",
    "call-of-duty": "/images/front-cod.jpg?v=front1",
    "arc-raiders": "/images/front-arc.jpg?v=front1",
    "rainbow-six-siege": "/images/front-r6.jpg?v=front1",
    "apex-legends": "/images/front-apex.jpg?v=front1",
    "rob-run": "/images/front-rob-run.png?v=front1",
    "rob-run-cheats": "/images/front-rob-run.png?v=front1"
  },
  /* Display order on homepage + /store */
  categoryOrder: [
    "fortnite",
    "hwid-spoofers",
    "rust",
    "call-of-duty",
    "arc-raiders",
    "rainbow-six-siege",
    "apex-legends",
    "rob-run"
  ],
  /* YouTube demos keyed by product slug / name match */
  productVideos: {
    rust: ["E7G1J5wlt_o", "5AYtlBj6UUc"],
    "rust-delta": ["E7G1J5wlt_o", "5AYtlBj6UUc"],
    fortnite: ["-Y5m5Z2eQu4", "ASuTGNy9J6s"],
    "fortnite-ultimate": ["-Y5m5Z2eQu4", "ASuTGNy9J6s"],
    private: ["-Y5m5Z2eQu4", "ASuTGNy9J6s"],
    "fortnite-private": ["-Y5m5Z2eQu4", "ASuTGNy9J6s"]
  },
  /* URL / folder slug → Komerza product slug or name key */
  productAliases: {
    "rust-delta": "rust",
    rust: "rust",
    "r6-inferno": "r6",
    "r6-shadow": "r6",
    r6: "r6",
    "apex-cheats": "apex",
    apex: "apex",
    "arc-raiders-hydra": "arc-raiders-melatonin",
    "arc-raiders-internal": "arc-raiders-melatonin",
    "arc-raiders-external": "arc-raiders-melatonin",
    "arc-raiders-melatonin": "arc-raiders-melatonin",
    "fortnite-ultimate": "fortnite-ultimate",
    private: "private",
    "fortnite-private": "private",
    "warzone-external-cheat": "cod",
    "mw4-hydra": "cod",
    cod: "cod",
    "permanent-spoofer": "permunban",
    permunban: "permunban",
    "temporary-spoofer": "temporary-spoofer",
    "bf6-cheats": "battlefield",
    battlefield: "battlefield",
    "rob-run-external": "rob-run-external",
    "rob-run-internal": "rob-run-external",
    "valorant-full": "valorant-full",
    "valorant-internal": "valorant-full"
  },
  /* Komerza slug/name → local /store/product/ folder (galleries live here) */
  productLocalPaths: {
    rust: "rust-delta",
    r6: "r6-inferno",
    apex: "apex-cheats",
    "arc-raiders-melatonin": "arc-raiders-hydra",
    private: "fortnite-ultimate",
    "fortnite-ultimate": "fortnite-ultimate",
    "fortnite-private": "fortnite-ultimate",
    cod: "warzone-external-cheat",
    permunban: "permanent-spoofer",
    "temporary-spoofer": "temporary-spoofer",
    battlefield: "bf6-cheats",
    "rob-run-external": "rob-run-external",
    "valorant-full": "valorant-full"
  }
};
