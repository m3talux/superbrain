ARG NODE_VERSION=26.15.0
FROM node:${NODE_VERSION}-trixie

RUN apt-get update \
 && apt-get install -y --no-install-recommends git curl ca-certificates libssl3t64 procps coreutils \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --create-home --shell /bin/bash tester \
 && mkdir -p /opt/live /work \
 && chown tester:tester /opt/live /work

USER tester
ENV HOME=/home/tester
ENV NPM_CONFIG_PREFIX=/home/tester/.npm-global
ENV PATH=/home/tester/.npm-global/bin:/home/tester/.local/bin:/home/tester/.opencode/bin:/home/tester/.grok/bin:/usr/local/bin:/usr/bin:/bin
WORKDIR /home/tester

RUN node --version > /opt/live/node.txt

# WHY: a failed install is written to the manifest and must not stop the build or hide the other tools.
RUN { npm install -g @anthropic-ai/claude-code@latest >/tmp/claude-code.log 2>&1 \
      && echo "claude-code claude $(claude --version 2>&1 | head -1)" \
      || echo "claude-code claude NOT INSTALLED: $(tail -3 /tmp/claude-code.log | tr '\n' ' ')"; } > /opt/live/claude-code.txt; cat /opt/live/claude-code.txt

RUN { npm install -g @opencode/cli@latest >/tmp/opencode.log 2>&1 \
      && echo "opencode opencode $(opencode --version 2>&1 | head -1)" \
      || echo "opencode opencode NOT INSTALLED: $(tail -3 /tmp/opencode.log | tr '\n' ' ')"; } > /opt/live/opencode.txt; cat /opt/live/opencode.txt

RUN { npm install -g @openai/codex@latest >/tmp/codex.log 2>&1 \
      && echo "codex codex $(codex --version 2>&1 | head -1)" \
      || echo "codex codex NOT INSTALLED: $(tail -3 /tmp/codex.log | tr '\n' ' ')"; } > /opt/live/codex.txt; cat /opt/live/codex.txt

RUN { npm install -g @github/copilot@latest >/tmp/copilot.log 2>&1 \
      && echo "copilot copilot $(copilot --version 2>&1 | head -1)" \
      || echo "copilot copilot NOT INSTALLED: $(tail -3 /tmp/copilot.log | tr '\n' ' ')"; } > /opt/live/copilot.txt; cat /opt/live/copilot.txt

RUN { curl -fsSL https://x.ai/cli/unified/install.sh -o /tmp/grok.sh >/tmp/grok.log 2>&1 \
      && bash /tmp/grok.sh </dev/null >>/tmp/grok.log 2>&1 \
      && echo "grok-build grok $(grok --version 2>&1 | head -1)" \
      || echo "grok-build grok NOT INSTALLED: $(tail -3 /tmp/grok.log | tr '\n' ' ')"; } > /opt/live/grok-build.txt; cat /opt/live/grok-build.txt

RUN { curl -fsSL https://antigravity.google/cli/install.sh -o /tmp/agy.sh >/tmp/agy.log 2>&1 \
      && bash /tmp/agy.sh </dev/null >>/tmp/agy.log 2>&1 \
      && echo "antigravity agy $(agy --version 2>&1 | head -1)" \
      || echo "antigravity agy NOT INSTALLED: $(tail -3 /tmp/agy.log | tr '\n' ' ')"; } > /opt/live/antigravity.txt; cat /opt/live/antigravity.txt
