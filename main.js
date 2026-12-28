import * as site from "./site.js";

const root = document.querySelector("#root");
async function start() {
  const route = location.pathname.split("/")[1];
  if (route === "admin") {
    const { admin } = await import("./admin.js");
    return admin(root);
  }
  // The admin shows unpublished changes here, in frames that carry the page
  const given = route === "preview" ? window.frameElement?.show : undefined;
  if (given) root.innerHTML = given.html;
  const refresh = site.start();
  given?.ready?.(refresh);
}
start().catch((error) => {
  console.error(error);
  if (!root.childElementCount)
    root.textContent = "Unable to load the site. Please refresh to try again.";
});
