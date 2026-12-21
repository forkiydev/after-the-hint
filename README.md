# After the Hint

A student gets a hint, answers correctly and returns a week later. Their first answer is wrong. They try again after seeing the solution. Which answer should count?

Pick a rule and inspect every record behind the score. The example below follows R02 from a practice question about a missing ticket to a new question about lost keys. You can change the rule, export the result and replay it on a second computer without a server or a model API.

## Try the counterexample

[Download the standalone demo](https://github.com/forkiydev/after-the-hint/raw/refs/heads/main/index.html) and open index.html in a modern browser. It works offline without an install. Every event is synthetic and every grade is assigned in advance. No Lingza data or application code is included.

![Offline demo showing the first unaided check for record R02, the assisted retry and the five eligible records out of twelve.](demo-r02.png)

1. Select R02. A learner fills the gap on a ticket question with a hint. A week later, on the new question, the first answer is incorrect. A corrected retry cannot replace it.
2. Select R07. A day-two check precedes a day-seven success. The earlier intervention matters, so the record is outside the seven-day analysis.
3. Switch from seven to three days. R10 joins the denominator. The numerator stays at three. Allow repeated text and R06 joins both counts.
4. Save the JSON. Reset the example, import the file and verify the counts and record IDs. Altering the reported numerator without updating the input makes verification fail.

## Reproduce from a terminal

Use Node.js 20 or later. No package installation is needed. From the directory containing this file, run

```sh
node --test audit.test.js
node replay.js
node replay.js example.json --json
```

Pass a file from the browser in place of example.json. A nonzero exit indicates a malformed or inconsistent packet. The browser and the CLI use the same scorer. An automated test checks that they remain identical.

## What is inside a packet?

The JSON object includes format, version, source, rule, traces and result. The source must be synthetic. Use a packet under 1 MB. One trace is one distinct learner and skill pair with one exercise. Each has an opaque, unique id, a skill, a practice turn and an ordered array of checks. Practice is the final turn of that exercise. Help refers to all help before that answer in that exercise. Response labels are correct or incorrect. A follow-up can also be unscored. The hours field measures whole hours since practice ended. Checks within a trace must have strictly increasing delays.

Each result includes the IDs counted as successful at practice, assisted successes at practice, every numerator and denominator ID at follow-up, excluded IDs grouped by primary reason, coverage and a decision for every input. An exclusion can have more than one cause. The first is used in the group totals. See audit.js for the executable definition and audit.test.js for boundary cases.

## Read the result carefully

The sample contains 12 fictional records. Eleven finish practice correctly, seven of those with help. At a minimum delay of 168 hours with a different prompt required, five records have an eligible first check and three are correct. These fractions describe different sets. There is no estimate of learning gain or comparison between tutors. Missing responses may be systematically different from observed ones.

The procedure checks only the first follow-up. It makes no claim that an early check can never be useful. Text inequality filters out exact repeats. Demonstrating a different skill context requires a separate review. The elapsed time has a lower bound and no upper bound. The tool does not infer assistance, judge answers, detect unrecorded practice, verify provenance or establish that a learner authored an answer. Consistency checks cannot detect a fabricated input and a matching output.

## What comes next

A research version would record prompt versions, evidence for assistance labels, disagreements, a preregistered response window and reviewer decisions. A prospective test would ask a second group to reconstruct a reported number from an exported packet and document every ambiguity. The current tool includes no human study or external validation.

For context, [Bastani and colleagues](https://pubmed.ncbi.nlm.nih.gov/40560616/) studied AI assistance in high-school mathematics. Their setting is distinct from this language example. [DataShop](https://datashop.dev.datashop.org/help?page=export) describes attempt and hint information in tutoring logs. [W3C PROV](https://www.w3.org/TR/prov-dm/) and [RO-Crate](https://www.researchobject.org/ro-crate/specification/1.2/) are possible targets for metadata export. This prototype does not implement those standards.

Developed with Codex. Version 0.1.0, December 2026.
