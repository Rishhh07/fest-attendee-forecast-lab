# Fest Attendee Forecast Lab

I want to build a production-quality functional web application called CampusFest Growth OS for the RISA Labs Growth APM assignment, Challenge A: Attendee Growth.

I have attached:

RISA Labs Growth APM Assignment.pdf

RISA_Growth_Calculation_Layer_v4.xlsx

(If available) the original Attendee Dataset.xlsx.

Read and analyse all attachments before proposing an implementation.

IMPORTANT INSTRUCTIONS:

Treat the assignment PDF as the authoritative source for requirements.

Treat calculation workbook v4 as the latest analytical source of truth. Do not use older assumptions or invent replacement figures.

Preserve the distinction between historical source facts, planning assumptions, forecasts, user-entered actuals and AI recommendations.

The project must be functional, not a static dashboard or UI mockup.

The embedded AI Growth Copilot is a high-priority feature and must work with the application's changing data.

Do not assume that a feature is implemented merely because its UI exists.

Do not introduce paid services or subscriptions. Prefer free-tier-compatible technologies.

Do not expose API keys or credentials in frontend code.

Use secure database policies. Never enable unrestricted anonymous write access.

Do not silently replace unavailable integrations with fake functionality.

Before writing code, provide:

Proposed application architecture.

Database schema and relationships.

Data import and validation strategy.

Calculation and metric definitions.

Page/component structure.

AI chatbot architecture and secure integration approach.

Free-tier compatibility and any external configuration requirements.

A phased implementation plan prioritising the most important evaluation criteria.

Identify any conflicting figures or missing source data before implementation.

Do not start coding, install packages, create database migrations or consume resources on implementation yet. I want to review the architecture first.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://fest-attendee-forecast-lab.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/5fe01f2c-0d39-488c-9d2d-ca7b27591575).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
