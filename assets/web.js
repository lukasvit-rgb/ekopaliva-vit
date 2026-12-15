// Menu na mobilu
const prepinac = document.querySelector(".menu-prepinac");
const menu = document.getElementById("mobilni-menu");
if (prepinac && menu) {
  prepinac.addEventListener("click", () => {
    const otevrit = menu.hidden;
    menu.hidden = !otevrit;
    prepinac.setAttribute("aria-expanded", String(otevrit));
    prepinac.textContent = otevrit ? "Zavřít" : "Menu";
  });
}
