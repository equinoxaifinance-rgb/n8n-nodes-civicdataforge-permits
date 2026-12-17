# CivicDataForge Rental Permits for n8n

Find the right jurisdiction before ordering a rental permit report. A city certificate and a county license can cover different things, even at the same address.

## First workflow: find markets that accept orders

On self-hosted n8n, install `n8n-nodes-civicdataforge-rental-permits` under Settings → Community nodes. The node is called **CivicDataForge Rental Permits**. The example uses only the public coverage directory.

1. Create a workflow with a **Manual Trigger** and connect it to **CivicDataForge Rental Permits**.
2. Set **Resource** to **Market** and **Operation** to **List Coverage**. Leave credentials empty. No address, account or payment is needed.
3. Click **Execute workflow**. Open the node's **Output** and select **JSON**. Each item describes one market.
4. To keep markets that accept orders, connect a **Filter** node. Set its Boolean condition to `{{ $json.orderable }}` **is true**. Use `{{ $json.key }}` as the **Market Key** in a later Prepare Order step.

You can also import [example.json](https://github.com/equinoxaifinance-rgb/n8n-nodes-civicdataforge-permits/blob/main/example.json) to run the coverage lookup.

Example input from one Manual Trigger item:

```json
{}
```

Example output item for Seattle:

```json
{
  "key": "seattle",
  "label": "Seattle, WA",
  "orderable": true,
  "paused": false,
  "lookup": "permit"
}
```

Availability changes. **Orderable** means the market accepts orders, not that a property has a permit. A paused market remains visible in the directory. The lookup field distinguishes permit searches (`permit`), project decisions (`project_only`) and markets absent from the address picker (`not_in_picker`).

## Choose an action

- **Check Address** — Choose a location and enter a street address including the unit. Example: Bend, OR / 60822 ONYX ST. Up to 25 free addresses per network per UTC day across API and MCP. A close match, a missing row or a source outage is not a legal finding.
- **List Rule Changes** — Read city rule cards and recent changes with source links. An empty change list does not establish that every source was reachable.
- **Prepare Order** — Select a plan, an orderable market key and one address per line. Sends those addresses to CivicDataForge and saves an unpaid order. Review the returned price, renewal cadence and Stripe checkout link before paying. Do not retry automatically. No results are included with an unpaid order.
- **Get Purchased Report** — Read a purchased report for the order associated with your credential.
- **Get Monitoring History** — Read saved checks for a monitoring subscription. A one-time audit does not include monitoring.

## Credentials and privacy

### Read an existing purchase

1. Open the private report link for your paid order. Copy only the value after `session_id=`, stopping before any `&` or `#`. Do not copy the whole URL.
2. In the node choose **Report → Get Purchased Report**. In the credential selector create a **CivicDataForge Report API** credential.
3. Paste that value into **Private Report Reference** and save. Use one credential per order. The credential check reads the report endpoint; it does not place another order.
4. Execute the node. Check the returned `fulfillment_state` before using the results. For a monitoring subscription, select **Get Monitoring History** with the same credential.

If validation fails, check that the order was paid and the reference contains no URL prefix or extra parameters. Do not place a second order to troubleshoot a credential.

Treat the reference as a password. Never add it to the canvas, example JSON or a shared workflow. Limit access to execution logs because results may include private addresses. This client contains no database or source collection service.

[Coverage](https://civicdataforge.steellantern.com/str-permit-cities) · [Pricing](https://civicdataforge.steellantern.com/pricing) · [Privacy](https://civicdataforge.steellantern.com/privacy)

Support: civicdataforgehq@gmail.com. Do not send private report links.
