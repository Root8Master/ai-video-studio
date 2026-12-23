FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
ENV DEBIAN_FRONTEND=noninteractive
WORKDIR /app

# Install system dependencies: ffmpeg, libmagic, Node.js, Chromium
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libmagic1 \
    chromium \
    curl \
    ca-certificates \
    gnupg \
    && rm -rf /var/lib/apt/lists/*

# Install Node.js (NodeSource setup for Node 18+)
RUN curl -fsSL https://deb.nodesource.com/setup_18.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*

# Python dependencies
COPY backend/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

# Copy application code
COPY backend /app/backend
COPY worker /app/worker

# Copy Remotion renderer and install npm packages
COPY renderer /app/renderer
RUN cd /app/renderer && npm install --no-audit --no-fund

ENV PYTHONPATH=/app
ENV MEDIA_ROOT=/app/data/media
ENV RENDERER_DIR=/app/renderer
# Remotion uses Chromium automatically from PATH; set explicitly if needed
ENV CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
