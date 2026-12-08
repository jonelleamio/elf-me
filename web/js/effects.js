// Decorative snow, sparkles and the occasional Santa. Purely visual (aria-hidden);
// hidden by CSS in calm mode and when the system asks for reduced motion.
export function startEffects(layer) {
    const add = (tag, className, styles = {}) => {
        const el = document.createElement(tag);
        el.className = className;
        Object.assign(el.style, styles);
        layer.append(el);
        return el;
    };
    for (let i = 0; i < 40; i++) {
        const size = `${2 + Math.random() * 5}px`;
        const flake = add("span", "snow", {
            width: size,
            height: size,
            left: `${Math.random() * 100}%`,
            opacity: (0.4 + Math.random() * 0.5).toFixed(2),
            animationDuration: `${9 + Math.random() * 12}s`,
            animationDelay: `${-Math.random() * 20}s`,
        });
        flake.style.setProperty("--drift", `${Math.round(Math.random() * 80 - 40)}px`);
    }
    for (const [i, [x, y]] of [[4, 22], [95, 18], [26, 92], [72, 88], [97, 60], [2, 70]].entries()) {
        const spark = add("img", "spark", {left: `${x}%`, top: `${y}%`, width: `${14 + (i % 3) * 6}px`, animationDelay: `${i * 0.5}s`});
        spark.src = "./assets/deco/sparkle.svg";
        spark.alt = "";
    }
    const santa = add("img", "santa");
    santa.src = "./assets/deco/santa.svg";
    santa.alt = "";
    setInterval(() => {
        santa.style.left = `${Math.random() < 0.5 ? 1 : 93}%`;
        santa.style.top = `${20 + Math.random() * 65}%`;
        santa.classList.add("visible");
        setTimeout(() => santa.classList.remove("visible"), 2500);
    }, 9000);
}
