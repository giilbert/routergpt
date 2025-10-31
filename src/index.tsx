import { Hono } from "hono";
import { generate } from "./generate";

const app = new Hono();

app.get("/", (ctx) => {
  return ctx.render(
    <div>
      <p>Hello!</p>
    </div>
  );
});

app.use(generate);

export default app;
