import { renderToString } from "react-dom/server";
import type { ReactNode } from "react";
import App, {AskMePage,BlogPage,AboutPage,ContactPage} from "./App";
import Gallery from "./gallery";
import SiteDesign from "./site-design";
import {LiveSiteProvider} from "./live-site";
import {ssrLocation} from "./ssr-path";

export function render() { ssrLocation.pathname = "/"; return renderToString(<App />); }

// Use exactly the same provider and layout as the browser on clean URLs.
// Otherwise hydration can briefly replay older database text or styling.
function renderPage(page: ReactNode, pathname = "/") {
  ssrLocation.pathname = pathname;
  return renderToString(<LiveSiteProvider><SiteDesign/>{page}</LiveSiteProvider>);
}
export function renderAskMe() { return renderPage(<AskMePage />, "/askme/"); }
export function renderBlog(pathname = "/blog/") { return renderPage(<BlogPage />, pathname); }
export function renderAbout() { return renderPage(<AboutPage />, "/aboutme/"); }
export function renderGallery() { return renderPage(<Gallery />, "/gallery/"); }
export function renderContact() { return renderPage(<ContactPage />, "/get-in-touch/"); }
