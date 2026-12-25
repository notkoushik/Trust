const root = document.querySelector("#root");
async function start() {
  const route = location.pathname.split("/")[1];
  if (route === "admin") {
    const { admin } = await import("./admin.js");
    return admin(root);
  }
  // The server normally sends the finished page; build it here if it did not
  if (!root.childElementCount) {
    const [{ page }, { complete }, res] = await Promise.all([
      import("./page.js"),
      import("./content.js"),
      fetch("/api/site"),
    ]);
    const { title, html } = page(route, complete(await res.json()));
    document.title = title;
    root.innerHTML = html;
  }
  const site = await import("./site.js");
  site.start();
}
start().catch((error) => {
  console.error(error);
  if (!root.childElementCount)
    root.textContent = "Unable to load the site. Please refresh to try again.";
});
