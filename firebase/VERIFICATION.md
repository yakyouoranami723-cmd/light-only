# Firestore Rules 検証記録

## CI checkpoint

- Tested Rules commit: `6aa2e819cdc088581dc88441c52bbedb2be9d3e3`
- GitHub Actions run: [53096073354](https://github.com/yakyouoranami-cmd/light-only/actions/runs/53096073354)
- Firestore Rules workflow result: success
- Total test assertions: **106 passed / 0 failed**
- The run covered the then-current Rules suite plus historical synthetic overlay/reference policy tests. It is evidence for the checked source only, not live `light-65413`.

## Additional assertions added after that run

Commit `e9290aa597d54a4700b7cb80f23235b3e79dff81` adds:
- no list access to `light_admins`;
- disabled / unknown legacy roles cannot manage a club;
- pending users can create owner-only encrypted backup chunks while remaining unable to create AI chats or send messages.

A new CI run is required before claiming these additions passed.

## What CI does not establish

CI does not deploy Rules or write live data, verify live project contents, run Gemma, publish Cloudflare Worker/GitHub Pages, or complete iPhone acceptance.
