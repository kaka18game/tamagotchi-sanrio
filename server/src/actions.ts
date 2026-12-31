import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { eq } from "drizzle-orm";
import * as schema from "./schema";

export const Actions = {
  getState: defineAction({
    description: "读取已保存的电子宠物游戏存档，没有存档时返回空。",
    request: z.object({}),
    response: z.object({ data: z.string().nullable() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.gameState).where(eq(schema.gameState.id, 1)).limit(1);
      return { data: rows[0]?.data ?? null };
    },
  }),
  saveState: defineAction({
    description: "保存电子宠物游戏存档（宠物状态、背包、图鉴与日记）。",
    request: z.object({ data: z.string().min(2).max(400000) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const existing = await db.select().from(schema.gameState).where(eq(schema.gameState.id, 1)).limit(1);
      if (existing[0]) {
        await db.update(schema.gameState).set({ data: args.data, updatedAt: now }).where(eq(schema.gameState.id, 1));
      } else {
        await db.insert(schema.gameState).values({ id: 1, data: args.data, updatedAt: now });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
