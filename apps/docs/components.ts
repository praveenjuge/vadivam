import { defineComponents } from "blume";
import Card from "./pages/_lib/Card.astro";
import DocsMenuLabel from "./pages/_lib/DocsMenuLabel.astro";
import SiteFooter from "./pages/_lib/SiteFooter.astro";

export default defineComponents({
  layout: { Footer: SiteFooter, PageHeader: DocsMenuLabel },
  mdx: { Card },
});
