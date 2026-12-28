# How a village decides

In Story, open **Neighbours** with **O** and choose **Weekly roda**. Adopt the short agreement to choose a decision method, drinking reserve and shared priority. Open **Commitments and decision rules** to write a promise, adjust the investment threshold and set different rules for membership, land, water, spending, work and changes to the agreement. Older villages can adopt an agreement without restarting. Sandbox remains available for unrestricted experiments.

After founding, **Our agreement** on the map and in Overview follows the village's choices. A season with a positive operating margin can still leave a neighbour hungry. A water target can be met while three volunteers demand a different rota. The numeric result and the residents' judgment have separate records.

## Try a contested garden

1. Give two residents weekday shifts. Draw a 12 × 12 m irrigated field with radish and leafy greens. Compare the estimated dry-day water, walking time, alternative plans and seed order. Paths and headlands count toward the footprint. Only beds grow crops.
2. Bring the plan to the roda. The proposed site remains free until agreement. Review each subject and each resident's response. Consent requires responses and no blocking objections. Consensus needs everyone's support. A majority needs more than half the eligible members, with a day for responses unless everyone agrees sooner.
3. Delegate within a limit and optionally permit a smaller, single-harvest trial. Close the Almanac and let time pass. A resident can suggest a revision. A vote cannot volunteer an unwilling neighbour. A missed ride, a changed site or a higher quote can prevent approval from turning into construction.
4. In **Decisions**, compare the revised plot with the original and read the objections. In **Evidence and weekly reviews**, check delivered harvest, inputs, irrigation and time. Follow the field from the map back to its record. A one-harvest bed rests until the village authorizes another planting plan.
5. At review, compare each person's account and any unresolved objections. Agree on a judgment, change the rota or propose new terms. An amendment preserves the earlier review and starts a new period.

## Reading the numbers

- The planting allowance covers field purchases including transport. Committed quotes reduce remaining authority. They do not reduce the bank balance until paid. Ordinary supply orders share a separate allowance, equal to the investment threshold, that renews every week however long the review period is. A single order at the threshold always needs agreement. Withdrawing an automatic purchase keeps the planners from asking for it again for a week. An approved order waits for opening hours and a free driver. Construction orders have project bills. Raising a grocery or kitchen setting is a recurring decision. Lowering one or switching it off applies at once. Households below one day of food can buy essentials immediately even when they hope to avoid purchases.
- Check **Food** for meal origins, groups, missed sittings, illness and time spent hungry. A meal served in town is separate from the village pantry. Sending away a sack or losing it to spoilage does not count as feeding a resident. A missing origin prevents a verified crop-share claim.
- A review uses 7, 28 or 90 full calendar days. The initial partial day does not qualify. Paid and unpaid activity is recorded from the time of agreement. Lost shift earnings are estimates, never cash expenses. Electricity supplied locally is consumption less grid imports over the same interval. Zero consumption leaves the share undefined.
- One drinking reserve covers reachable household tanks. Direct rain, stored rain and reclaimed water have separate records. Drinking can draw stock below the target. Irrigation cannot spend the protected amount. The **Ecology** lens locates intakes and covered pits. See [river recovery](naturalist-journal.md) and [waste service](sanitation.md).
- Time estimates use the model's route assumptions. Actual assignments, weather, time away and access can change the outcome. A trial is not a forecast for the next season.

## Reproduce the comparisons

Run from the project root. These commands write local artifacts. No network access is needed.

```sh
node scripts/playtest-commons-coast.mjs
node scripts/playtest-commons-seasons.mjs
node scripts/playtest-commons.mjs fresh paraty growth prepared
node scripts/playtest-commons-replay.mjs paraty 60 fast --charter
node scripts/playtest-commons-replay.mjs paraty-buy 60 fast --charter
```

The coastal run writes the starting save needed by the longer comparison. The two Paraty branches read one opening save. Run the default Paraty branch first for each mode. Omitting `--charter` preserves the earlier playtest's agreement-free strategy. The Story driver uses the desktop controls. The other experiments run the simulation directly.
