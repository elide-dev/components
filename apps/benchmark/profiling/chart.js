(async function () {
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const input = document.querySelector('input[type="range"]');
  const { left, width } = input.getBoundingClientRect();
  const intervals = [];
  let last;
  performance.mark("eld:chart:start");
  for (let i = 0; i < 120; i++) {
    const now = await frame();
    if (last !== undefined) intervals.push(now - last);
    last = now;
    input.dispatchEvent(new PointerEvent("pointermove", {
      pointerType: "mouse", bubbles: true, clientX: left + width * (1 - i / 119),
    }));
  }
  await frame();
  await frame();
  await frame();
  performance.mark("eld:chart:end");
  return { intervals, selected: input.value, label: document.querySelector("figcaption bdi").textContent };
})
