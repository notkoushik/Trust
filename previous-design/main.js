const root = document.querySelector("#root");
async function start() {
  const route = location.pathname.split("/")[1];
  if (route === "admin") {
    const { admin } = await import("./admin.js");
    return admin(root);
  }
  const [{ render }, res] = await Promise.all([
    import("./public-site.js"),
    fetch("/api/site"),
  ]);
  const { content } = await res.json();
  render(root, route, content);
}
start().catch((error) => {
  console.error(error);
  root.textContent = "Unable to load the site. Please refresh to try again.";
});
