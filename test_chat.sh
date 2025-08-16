#!/bin/bash

# Test script for chat client
echo "Testing Comedy Chat Client"
echo "========================="
echo ""

# Create input for testing
cat << 'EOF' | node chat_client.js
/help
/comedians
/transcript I was at the gym yesterday and this guy was grunting so loud
/search airplane food
/exit
EOF