# CivicDataForge Rental Permits for n8n

Find the right jurisdiction before ordering a rental permit report. A city certificate and a county license can cover different things, even at the same address.

## First run

On self-hosted n8n, install `n8n-nodes-civicdataforge-rental-permits` under Settings → Community nodes. The node is called **CivicDataForge Rental Permits**. The example uses only the public coverage directory.

Import example.json from this repository, then execute the workflow. List Coverage returns one item per market with its key, lookup type and ordering availability. No account or payment is needed to list coverage.

## Choose an action

- **Check Address** — Choose a location and enter a street address including the unit. Example: Bend, OR / 60822 ONYX ST. Up to 25 free addresses per network per UTC day across API and MCP. A close match, a missing row or a source outage is not a legal finding.
- **List Rule Changes** — Read city rule cards and recent changes with source links. An empty change list does not establish that every source was reachable.
- **Prepare Order** — Select a plan, an orderable market key and one address per line. Sends those addresses to CivicDataForge and saves an unpaid order. Review the returned price, renewal cadence and Stripe checkout link before paying. Do not retry automatically. No results are included with an unpaid order.
- **Get Purchased Report** — Read a purchased report for the order associated with your credential.
- **Get Monitoring History** — Read saved checks for a monitoring subscription. A one-time audit does not include monitoring.

## Credentials and privacy

For the last two actions only, create a CivicDataForge Report API credential in n8n. Use just the private session_id value from your own paid report URL. Treat it as a password. Never add it to the canvas, example JSON or a shared workflow. Each credential reads one order. Limit access to execution logs because results may include private addresses. This client contains no database or source collection service.

[Coverage](https://civicdataforge.steellantern.com/str-permit-cities) · [Pricing](https://civicdataforge.steellantern.com/pricing) · [Privacy](https://civicdataforge.steellantern.com/privacy)

Support: civicdataforgehq@gmail.com. Do not send private report links.
