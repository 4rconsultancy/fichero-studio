import "@fontsource/inter/500.css";
import "@fontsource/inter/700.css";
import "./app.css";
import { mount } from "svelte";
import App from "./App.svelte";

async function start() {
  // labels are drawn on canvas with Inter: make sure it is loaded before the first render
  try {
    await Promise.all([document.fonts.load("700 20px Inter"), document.fonts.load("500 20px Inter")]);
  } catch {
    /* fall back to system fonts */
  }
  mount(App, { target: document.getElementById("app")! });
}
start();
