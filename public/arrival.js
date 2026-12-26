// Checks, before the page is drawn, whether the sanctum doors have already
// opened for this visitor on another page of the site
if (document.referrer.startsWith(location.origin + "/"))
  document.documentElement.classList.add("inside");
