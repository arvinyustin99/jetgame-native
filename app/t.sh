#!/bin/zsh
# t.sh name [options]: run tests/name.js without a window; stopped after LIMIT seconds (default 60)
setopt no_bg_nice 2>/dev/null # else macOS runs a test at low speed while a game is open
cd "$(dirname "$0")"; cat tests/common.js tests/$1.js > build/_$1.js; n=$1; shift; mkdir -p out/$n
${JL:-./build/Jetline} --test build/_$n.js --out out/$n "$@" > out/$n.log 2>&1 & P=$!
( sleep ${LIMIT:-60}; kill $P 2>/dev/null && echo "STOPPED at limit" >> out/$n.log ) > /dev/null 2>&1 & W=$!
wait $P; echo "exit $?"; pkill -P $W; kill $W 2>/dev/null; cut -c1-600 out/$n.log | head -${LINES_MAX:-60}
