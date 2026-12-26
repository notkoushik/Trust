import * as site from "./site.js";

const root = document.querySelector("#root");
async function start() {
  const route = location.pathname.split("/")[1];
  if (route === "admin") {
    const { admin } = await import("./admin.js");
    return admin(root);
  }
  // The admin shows unpublished changes here, inside its own window
  if (route === "preview") {
    const { page } = await import("./page.js");
    const { content, pictures, path } = parent.preview;
    root.innerHTML = page(path.split(/[/#]/)[1], content, false, pictures).html;
  }
  site.start();
}
start().catch((error) => {
  console.error(error);
  if (!root.childElementCount)
    root.textContent = "Unable to load the site. Please refresh to try again.";
});
