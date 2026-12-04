# Database change for sorting by mention date

**What changes:** the ticket list will also return, for each ticket, when each mentioned person was last mentioned. Today it returns only who was mentioned. The Mentions header needs these dates to order the tickets.

**How:** the existing ticket list function is replaced by an identical copy with 8 extra lines that read the latest date per person from the mentions list added earlier today.

**What does not change:** no new tables, no changes to comments, mentions, tickets, estimates or time logs; no data is modified; who can see or do what stays exactly the same. Archive and restore need no change.

**Speed:** it reads the same indexed mentions as the column already does; I will time it on your largest project after applying.
