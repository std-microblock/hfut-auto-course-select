import { createElement, render } from "preact";
import { App } from "./ui/App";
// @ts-ignore
import css from "./style.css";

const style = document.createElement("style");
style.textContent = css;
document.head.appendChild(style);

const wrapperHelper = document.createElement("div");
wrapperHelper.classList.add('course-select-helper');
wrapperHelper.classList.add('hidden');
document.body.appendChild(wrapperHelper);
render(createElement(App, {}), wrapperHelper);

const btnShowHelper = document.createElement("button");
btnShowHelper.textContent = "抢";
btnShowHelper.classList.add('btn-show-helper');
document.body.appendChild(btnShowHelper);

// drag and auto position
btnShowHelper.addEventListener("mousedown", (e) => {
    const offsetX = e.clientX - btnShowHelper.getBoundingClientRect().left;
    const offsetY = e.clientY - btnShowHelper.getBoundingClientRect().top;

    let moved = false
    const onMouseMove = (e) => {
        btnShowHelper.style.left = `${e.clientX - offsetX}px`;
        btnShowHelper.style.top = `${e.clientY - offsetY}px`;
        moved = true;
    };

    document.addEventListener("mousemove", onMouseMove);

    document.addEventListener("mouseup", () => {
        document.removeEventListener("mousemove", onMouseMove);

        if (!moved) {
            switchHelperVisibility();
        } else {
            // auto position
            const screenWidth = window.innerWidth;
            const screenHeight = window.innerHeight;
            const btnRect = btnShowHelper.getBoundingClientRect();
            const btnCenterX = btnRect.left + btnRect.width / 2;
            const btnCenterY = btnRect.top + btnRect.height / 2;
            if (btnCenterX < screenWidth / 2) {
                btnShowHelper.style.left = '10px';
            } else {
                btnShowHelper.style.left = `${screenWidth - btnRect.width - 10}px`;
            }
        }
    }, { once: true });

});

let isHelperVisible = false;

const switchHelperVisibility = () => {
    isHelperVisible = !isHelperVisible;
    if (isHelperVisible) {
        wrapperHelper.classList.remove('hidden');
        btnShowHelper.textContent = '×';
    } else {
        wrapperHelper.classList.add('hidden');
        btnShowHelper.textContent = '抢';
    }
}

// switchHelperVisibility()