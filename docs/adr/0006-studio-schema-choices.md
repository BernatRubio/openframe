---
status: accepted
---

# Studio schema: years not dates, Project types fixed in code, empty means absent

The Studio schema follows `docs/entity-graph.drawio`. Where the graph leaves the shape of a property open, we chose:

- **Dates are years, except periods.** A Project's and a Caption's date is a year. A Job's or Education's period is a start month and year, with an optional end (empty means ongoing), picked from a calendar. Sanity stores a full date, but the day is ignored. Projects in the same year are ordered by hand in the Studio (drag and drop), not by date.
- **A Project's type is picked from a list kept in code** (`studio/schemaTypes/projectTypes.ts`). Types are for grouping and filtering, so a fixed vocabulary keeps them consistent. This is an exception to ADR-0001's rule that the Designer controls all text: adding a type needs the Developer. The stored value is a key, so renaming a type's label is free, but changing a key means migrating the Projects that use it.
- **Credits are role and name pairs**, e.g. Photography: Jane Doe, so the Developer controls how they look.
- **A Discipline's "type" in the graph is its name.**
- **A Job has a title**, the position held. The original graph left it out, and a CV entry needs it. We added it to the graph.
- **An empty Manifesto, Slideshow or Book means the Project has none.** The glossary's "at least one of text or image" is how a Manifesto is defined to exist. It isn't a rule that blocks publishing. The Studio only complains when there's a Caption but nothing for it to describe.
- **Every image has an optional alt text.** It isn't in the graph, but it's content the Designer knows best.

## Consequences

- Moving from years to full dates later means migrating every Project and Caption.
- The schema name for Reference is `projectReference`, because `reference` is a built-in Sanity type.
