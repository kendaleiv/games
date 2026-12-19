import { ClawGame, TIME_LIMIT, TOTAL } from './claw.mjs';

const byId = id => document.getElementById(id);
const story = byId('story');
const panel = byId('round-panel');
const characterChoice = byId('character-choice');
const selectedCharacter = () => characterChoice.querySelector(':checked').value;
const roundButton = byId('round-button');
const exitButton = byId('exit-button');
const dropButton = byId('drop');
const leftButton = byId('move-left');
const rightButton = byId('move-right');
const prizeGroup = byId('prizes');
const keys = new Set();
const pointers = new Map();
const arrowDirections = { ArrowLeft: -1, ArrowRight: 1 };
let game = new ClawGame(selectedCharacter());
let previousPhase;
let previousLevel;
let previousCharacter;
let previousFrame;
let prizeNodes = [];

function render() {
  const { phase, level, lifts, x, y, prize, grabLane, character } = game;
  const { kind: target, name, label } = character;
  const characterChanged = previousCharacter !== character;
  const active = ['aiming', 'dropping', 'raising'].includes(phase);
  const canSteer = phase === 'aiming' || phase === 'dropping';
  const seconds = Math.ceil(game.time);
  if (byId('time').textContent !== String(seconds)) byId('time').textContent = seconds;
  byId('clock').classList.toggle('urgent', game.rush > 0 || seconds <= 10);
  byId('claw').setAttribute('transform', `translate(${x} ${y})`);
  byId('cord').setAttribute('x1', x);
  byId('cord').setAttribute('x2', x);
  byId('cord').setAttribute('y2', y);
  byId('trolley').setAttribute('x', x - 11);

  const prizes = game.prizes();
  if (characterChanged) {
    byId('portrait').setAttribute('href', `#${target}`);
    byId('story-character').setAttribute('href', `#${target}`);
    byId('character-label').textContent = label;
    byId('cabinet').setAttribute('aria-label', `Claw ball above ${label}, rainbow stars, and rainbows`);
    previousCharacter = character;
  }
  if (previousLevel !== level || characterChanged) {
    prizeNodes = prizes.map(({ kind }) => {
      const node = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      node.setAttribute('href', `#${kind}`);
      return node;
    });
    prizeGroup.replaceChildren(...prizeNodes);
    byId('level').textContent = `${level} / ${TOTAL}`;
    previousLevel = level;
  }
  const showPrizes = active || phase === 'ready' || phase === 'timeout';
  prizeNodes.forEach((node, lane) => {
    node.setAttribute('transform', `translate(${prizes[lane].x} 309) scale(${prizes[lane].kind === target ? 0.8 : 0.87})`);
    node.setAttribute('visibility', showPrizes && !(phase === 'raising' && lane === grabLane) ? 'visible' : 'hidden');
  });

  if (phase === previousPhase && !characterChanged) return;
  byId('left').textContent = TOTAL - lifts;
  byId('notice').textContent = phase === 'ready'
    ? `Lift ${name} once per level. You have ${TIME_LIMIT} seconds for each lift.`
    : game.notice;
  const carried = byId('carried');
  carried.setAttribute('visibility', phase === 'raising' && prize ? 'visible' : 'hidden');
  if (prize) carried.setAttribute('href', `#${prize}`);
  leftButton.disabled = rightButton.disabled = !active;
  leftButton.setAttribute('aria-disabled', !canSteer);
  rightButton.setAttribute('aria-disabled', !canSteer);
  dropButton.disabled = !active;
  dropButton.setAttribute('aria-disabled', phase !== 'aiming');
  panel.hidden = active;
  characterChoice.hidden = phase !== 'ready';
  roundButton.hidden = phase === 'won';
  exitButton.hidden = phase !== 'won';
  if (!active) {
    const [title, button] = {
      ready: ['Ready, rescuer?', 'Start Level 1'],
      between: [`${name} is one lift higher!`, `Start Level ${level}`],
      timeout: ["Time's up!", `Retry Level ${level}`],
      won: [`${name} is free!`, ''],
      home: ['Home sweet home!', 'Play again'],
    }[phase];
    byId('round-title').textContent = title;
    roundButton.textContent = button;
    if (previousPhase && phase !== previousPhase && phase !== 'home') {
      (phase === 'won' ? exitButton : roundButton).focus();
    }
    clearInput();
  }
  previousPhase = phase;
}

function clearInput() {
  keys.clear();
  pointers.clear();
}

function openStory() {
  const ending = game.phase === 'home';
  const { name } = game.character;
  byId('story-title').textContent = ending ? 'Home Sweet Home' : `${name}'s Story`;
  const storyText = byId('story-text');
  storyText.textContent = ending
    ? `With one last lift, ${name} tumbles out of the machine, waves goodbye to the stars and rainbows, and heads home to the bamboo garden.`
    : `${name} followed a trail of twinkling stars into the Starlight Arcade and got stuck in the magic claw machine! Give ${name} ten lifts to get back to the bamboo garden.`;
  byId('home-sparkles').setAttribute('visibility', ending ? 'visible' : 'hidden');
  byId('story-close').textContent = ending ? 'Close story' : 'Back to the claw';
  clearInput();
  story.showModal();
}

byId('story-button').addEventListener('click', openStory);
characterChoice.addEventListener('change', () => {
  game = new ClawGame(selectedCharacter());
  render();
});
story.addEventListener('close', () => {
  if (game.phase === 'home' && document.activeElement === document.body) roundButton.focus();
});
roundButton.addEventListener('click', () => {
  if (game.phase === 'home') {
    game = new ClawGame(selectedCharacter());
    render();
    characterChoice.querySelector(':checked').focus();
    return;
  }
  game.start();
  render();
  dropButton.focus();
});
exitButton.addEventListener('click', () => {
  game.leave();
  render();
  roundButton.focus();
  openStory();
});
dropButton.addEventListener('click', () => {
  game.drop();
  render();
});

for (const [button, direction] of [[leftButton, -1], [rightButton, 1]]) {
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || button.getAttribute('aria-disabled') === 'true') return;
    button.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, direction);
    game.steer(direction, 0.07);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(event, ({ pointerId }) => pointers.delete(pointerId));
  }
  button.addEventListener('click', event => {
    if (event.detail === 0) game.steer(direction, 0.07);
  });
}

window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || story.open || !panel.hidden) return;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    if (!event.repeat) game.drop();
  } else if (arrowDirections[event.key]) {
    event.preventDefault();
    if (!keys.has(event.key)) game.steer(arrowDirections[event.key], 0.045);
    keys.add(event.key);
  }
});
window.addEventListener('keyup', event => keys.delete(event.key));
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => {
  clearInput();
  previousFrame = undefined;
});

function frame(now) {
  const seconds = previousFrame === undefined ? 0 : Math.min(0.1, (now - previousFrame) / 1000);
  previousFrame = now;
  if (!story.open && !document.hidden) {
    const directions = [...Array.from(keys, key => arrowDirections[key]), ...pointers.values()];
    game.step(seconds, Number(directions.includes(1)) - Number(directions.includes(-1)));
  }
  render();
  requestAnimationFrame(frame);
}

render();
requestAnimationFrame(frame);
