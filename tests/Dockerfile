FROM node:24-alpine
RUN apk add --no-cache chromium mesa-dri-gallium && npm install --prefix /qa playwright-core@1.66.0 --no-audit --no-fund
RUN apk add --no-cache xvfb-run xauth mesa-gl mesa-egl
ENV LIBGL_ALWAYS_SOFTWARE=1
WORKDIR /qa
USER node
ENTRYPOINT ["xvfb-run","-a","node","/qa/tests/virtual.mjs"]

