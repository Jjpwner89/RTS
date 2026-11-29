# V2 build tracks: who may start

The orchestrator edits this file. A track's builder waits until its line says `go`, then builds its specs in order.
A line may name what the builder must read first (a review's fixes, a spec changed since the builder was briefed).

track-a: wait   (V2-3 relationships, then V2-4 actions; stands on V2-2)
track-b: wait   (V2-5 characters in armies, then V2-6 death and succession; stands on V2-2, and V2-6 on V2-3)
track-c: wait   (V2-7 your lord, then V2-8 named villagers; stands on V2-1, and V2-7 on V2-5's presence list)

## Save versions

V2-1 took versions 2, 3 and 4. V2-2 takes 5. After that, a track takes the next free number at the moment it pushes a save change; if a rebase shows another track took it first, renumber yours and its migration, and say so in your report.
