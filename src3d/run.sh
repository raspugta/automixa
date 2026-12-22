#!/usr/bin/env bash
# Run one Blender job so it can never take the PC down (12 Dec: two crashes, the island test hit 11.7 GB on this 14 GB machine).
#  1. call the snap's real binary: the snap launcher would move Blender into its own cgroup and escape the cap
#  2. systemd scope with a hard MemoryMax and no swap
#  3. a watchdog that kills Blender as soon as its RSS passes CAP_MB (default 5000), polled twice a second
# usage: [ENV=..] [CAP_MB=..] blender/run.sh blender/s_x.py [logfile]
CAP_MB=${CAP_MB:-5000}
LOG=${2:-/dev/stdout}
BL=/snap/blender/current/blender
systemd-run --user --scope --quiet -p MemoryMax=$((CAP_MB + 800))M -p MemorySwapMax=0 \
  nice -n 10 "$BL" -b --factory-startup -P "$1" > "$LOG" 2>&1 &
P=$!
PEAK=0
while kill -0 $P 2>/dev/null; do
  M=$(ps --ppid $P -o rss= 2>/dev/null | awk '{s+=$1} END {print int(s/1024)}')
  M2=$(ps -p $P -o rss= 2>/dev/null | awk '{print int($1/1024)}')
  M=$(( ${M:-0} + ${M2:-0} )); [ $M -gt $PEAK ] && PEAK=$M
  if [ $M -gt $CAP_MB ]; then
    echo "WATCHDOG: blender at ${M} MB > ${CAP_MB} MB, killed" | tee -a "$LOG" >&2
    pkill -9 -P $P; kill -9 $P; break
  fi
  sleep 0.5
done
wait $P 2>/dev/null; RC=$?
echo "peak ${PEAK} MB, exit ${RC}" >&2
exit $RC
