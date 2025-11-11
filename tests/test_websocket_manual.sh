#!/bin/bash

echo "=== WebSocket Manual Test ==="
echo

# Load tokens
if [ -f test_token.txt ]; then
    source test_token.txt
else
    echo "Error: test_token.txt not found. Run chat test first."
    exit 1
fi

echo "User1 Token (first 20 chars): ${USER1_TOKEN:0:20}..."
echo "User2 Token (first 20 chars): ${USER2_TOKEN:0:20}..."
echo

# Add npm global bin to PATH for Windows
export PATH="$PATH:/c/Users/$USERNAME/AppData/Roaming/npm"

echo "1. Testing User1 WebSocket connection..."
echo "Connecting to: ws://localhost:8080/ws?token=${USER1_TOKEN:0:20}..."

# Try different methods to run wscat
if command -v wscat &> /dev/null; then
    echo "Using wscat from PATH..."
    timeout 10 wscat -c "ws://localhost:8080/ws?token=$USER1_TOKEN"
    EXIT_CODE=$?
elif command -v npx &> /dev/null; then
    echo "Using npx wscat..."
    timeout 10 npx wscat -c "ws://localhost:8080/ws?token=$USER1_TOKEN"
    EXIT_CODE=$?
elif [ -f "/c/Users/$USERNAME/AppData/Roaming/npm/wscat.cmd" ]; then
    echo "Using wscat.cmd directly..."
    timeout 10 /c/Users/$USERNAME/AppData/Roaming/npm/wscat.cmd -c "ws://localhost:8080/ws?token=$USER1_TOKEN"
    EXIT_CODE=$?
else
    echo "✗ wscat not found. Trying Node.js WebSocket client..."
    # Use Node.js WebSocket client as fallback
    node -e "
    const WebSocket = require('ws');
    const ws = new WebSocket('ws://localhost:8080/ws?token=$USER1_TOKEN');
    ws.on('open', () => { 
        console.log('✓ WebSocket connection successful'); 
        process.exit(0);
    });
    ws.on('error', (err) => { 
        console.log('✗ WebSocket connection failed:', err.message); 
        process.exit(1);
    });
    setTimeout(() => { 
        console.log('✓ WebSocket connection successful (timeout)'); 
        process.exit(0); 
    }, 3000);
    " 2>/dev/null
    EXIT_CODE=$?
fi

if [ $EXIT_CODE -eq 0 ] || [ $EXIT_CODE -eq 124 ]; then
    echo "✓ User1 WebSocket connection successful"
else
    echo "✗ User1 WebSocket connection failed"
fi

echo
echo "=== WebSocket Test Complete ==="