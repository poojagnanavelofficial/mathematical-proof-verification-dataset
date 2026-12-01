# Proof Breakpoint

A small dataset of 24 original propositional arguments in 12 matched pairs. Each family has a valid version and an invalid version, both assigned to the same split. Training contains six families, development three, and test three. IDs are opaque, and the blind export omits the labels.

Run `python -m http.server 8000 --directory public` and open http://localhost:8000. The workbench verifies each inference by exhaustive truth-table enumeration over the atoms used by the cited premises and conclusion. The earliest failing line and a deterministic witness are included in the labeled JSONL. The workbench also identifies locally valid steps that depend on an invalid line. This is a microbenchmark for propositional entailment and dependency tracking.

A JSONL row contains the split, family, goal, and ordered steps. `from: null` declares a premise. All other references are one-based earlier line numbers. Formula ASTs use strings for atoms and arrays for logical operators. `counterexample` is an assignment for the first failing local inference, or null for a valid proof.
