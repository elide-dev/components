import React from "react";
import { hydrateRoot } from "react-dom/client";
import { ChartApp } from "./ChartApp";
import "./style.css";

hydrateRoot(document.getElementById("root")!, <ChartApp />);
