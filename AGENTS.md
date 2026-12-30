# BidScout repository instructions

Read [BUILD_STATUS.md](BUILD_STATUS.md), the [master](docs/BidScout_Master_Prompt.md), the [design system](docs/DESIGN_SYSTEM.md) and the relevant [owner-supplied prompt](docs/BidScout_12_Build_Prompts.md) before development. See [HANDOVER.md](HANDOVER.md) when resuming from a new account.

- The owner's 12-stage sequence supersedes the master’s automatic start and five-stage execution order. Only implement a stage when the owner sends its numbered instruction. Reading a file or resuming a session does not authorize development. Stop after each stage.
- Preserve existing work. Use isolated development services. No public deployment, real charges, actual email delivery or tender submissions. Keep sensitive data out of Git, logs, fixtures and screenshots.
- Follow the master’s evidence and test rules. Run relevant checks, fix failures and rerun. Update BUILD_STATUS.md with results, manual verification, changes, limitations and dependencies. Use PASS, PARTIAL or BLOCKED. Identify simulated evidence explicitly.
- Commit completed project changes and push to the owner's GitHub repository at https://github.com/mikhail0777/BidScout.git. Verify the remote revision. Preserve remote history and unrelated work.
