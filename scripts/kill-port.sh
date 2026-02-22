#!/bin/bash
# Kill process on port 3001 (Linux/Mac)
PORT=3001
PID=$(lsof -ti:$PORT)
if [ -n "$PID" ]; then
    echo "Killing process $PID on port $PORT"
    kill -9 $PID
    echo "Port $PORT is now free"
else
    echo "No process found on port $PORT"
fi
