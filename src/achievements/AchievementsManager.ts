import { EventBus } from "../engine/EventBus";
import { SaveManager } from "../engine/SaveManager";

export type AchievementMetric =
  | "runs"
  | "distance"
  | "coins"
  | "jumps"
  | "doubleJumps"
  | "slides"
  | "powerups";

interface AchievementDef {
  id: string;
  name: string;
  description: string;
  metric: AchievementMetric;
  target: number;
}

const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first-run", name: "First Steps", description: "Complete 1 run", metric: "runs", target: 1 },
  { id: "runs-25", name: "Committed Runner", description: "Complete 25 runs", metric: "runs", target: 25 },
  { id: "distance-1000", name: "Kilometer Club", description: "Travel 1000m total", metric: "distance", target: 1000 },
  { id: "distance-10000", name: "Marathon Turtle", description: "Travel 10000m total", metric: "distance", target: 10000 },
  { id: "coins-100", name: "Shell Collector", description: "Collect 100 shells", metric: "coins", target: 100 },
  { id: "coins-1000", name: "Treasure Turtle", description: "Collect 1000 shells", metric: "coins", target: 1000 },
  { id: "jumps-100", name: "Hoppy", description: "Jump 100 times", metric: "jumps", target: 100 },
  { id: "jumps-1000", name: "Gravity Negotiator", description: "Jump 1000 times", metric: "jumps", target: 1000 },
  { id: "double-jumps-100", name: "Air Artist", description: "Double jump 100 times", metric: "doubleJumps", target: 100 },
  { id: "slides-100", name: "Slide Master", description: "Slide 100 times", metric: "slides", target: 100 },
  { id: "powerups-25", name: "Power Fan", description: "Collect 25 powerups", metric: "powerups", target: 25 },
];

export class AchievementsManager {
  constructor(
    private bus: EventBus,
    private save: SaveManager
  ) {}

  report(metric: AchievementMetric, amount: number): void {
    for (const achievement of ACHIEVEMENTS) {
      if (achievement.metric !== metric) continue;

      const current = this.save.data.achievements[achievement.id] ?? 0;
      if (current >= achievement.target) continue;

      const next = current + amount;
      this.save.data.achievements[achievement.id] = next;

      if (next >= achievement.target) {
        this.bus.emit("achievement:unlocked", {
          id: achievement.id,
          name: achievement.name,
          description: achievement.description,
        });
      }
    }

    this.save.save();
  }
}