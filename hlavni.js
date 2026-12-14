// Otevře vybranou hru přímo na hlavní stránce.
function openGame(id) {
    const menu = document.getElementById("menu");
    const gameView = document.getElementById("gameView");
    const game = document.getElementById(id);

    if (!menu || !gameView || !game) return;

    menu.classList.add("hidden");
    gameView.hidden = false;

    document.querySelectorAll(".game").forEach(section =>
        section.classList.remove("active")
    );

    game.classList.add("active");

    window.scrollTo({ top: 0, behavior: "smooth" });
}

// Vrátí se zpět do menu. Spouští se kliknutím na ROYAL CASINO
// nebo na tlačítko "Zpět na menu".
function showMenu() {
    const menu = document.getElementById("menu");
    const gameView = document.getElementById("gameView");

    if (!menu || !gameView) return;

    document.querySelectorAll(".game").forEach(section =>
        section.classList.remove("active")
    );

    gameView.hidden = true;
    menu.classList.remove("hidden");

    window.scrollTo({ top: 0, behavior: "smooth" });
}
