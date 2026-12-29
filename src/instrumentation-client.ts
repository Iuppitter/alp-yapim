import { initBotId } from "botid/client/core";

// checkBotId() in the route treats every request to a path missing from this list as a bot.
initBotId({
    protect: [{ path: "/api/contact", method: "POST" }],
});
