---
status: accepted
---

# A Project belongs to one or more Disciplines

The original entity graph shows one Discipline owning many Projects. We deliberately changed this: a Project holds an array of references to Disciplines (at least one), because a piece of work can span several fields of practice. Disciplines don't list their Projects. Listing pages query Projects by Discipline reference instead.
