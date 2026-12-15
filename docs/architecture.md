# Nexus Pulse: Architecture overview

The diagram shows the main parts of the product and the direction of requests. It omits hosts, addresses and implementation details.

```mermaid
flowchart LR
    U([User])
    C0["Web app<br/><small>interface and visualiser</small>"]
    C1["Real-time API<br/><small>voice pipeline and sessions</small>"]
    C2["Accounts<br/><small>sign-in</small>"]
    U --> C0
    C0 --> C1
    C0 --> C2
```

| Part | Role |
|---|---|
| Web app | interface and visualiser |
| Real-time API | voice pipeline and sessions |
| Accounts | sign-in |
