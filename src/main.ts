import { EventBus } from "./engine/EventBus";
import { SaveManager } from "./engine/SaveManager";
import { AudioManager } from "./audio/AudioManager";
import { UIManager } from "./ui/UIManager";
import { Input } from "./engine/Input";
import { Game } from "./game/Game";

const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;

const bus = new EventBus();
const save = new SaveManager();
const audio = new AudioManager(save);
const ui = new UIManager(bus, save);

// Input wires itself to the bus and DOM in its constructor; no handle needed.
new Input(bus, canvas);

const game = new Game(canvas, bus, save, audio, ui);
game.start();