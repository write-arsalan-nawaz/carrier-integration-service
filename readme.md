# Carrier Integration Service

A TypeScript-based backend service that normalizes shipping rate fetching from various carriers, starting with UPS. This service is designed to be extensible, strongly typed, and production-ready.

## 🚀 Getting Started

### Prerequisites

- Node.js (v18+)
- npm

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure environment:
   ```bash
   cp .env.example .env
   ```
   *Note: Since this is a stubbed implementation, we do not need valid UPS credentials to run the tests.*

### Running Tests

This project relies on **Integration Tests** to verify logic without hitting live APIs.

```bash
npm test
```

### Running the CLI Demo

A simple CLI entry point is provided to demonstrate usage:

```bash
npm start
```

## 🏗 Architecture & Design

### Domain-Driven Design
The core business logic lies in `src/domain`.
- **`types.ts`**: Defines the normalized `RateRequest` and `RateResponse` interfaces that all carriers must adhere to.
- **`schemas.ts`**: Zod schemas for runtime validation of all inputs.

### Carrier Abstraction
Each carrier is isolated in its own directory (e.g., `src/carriers/ups`).
- **`CarrierService` Interface**: All carrier implementations must implement this interface, ensuring they can be swapped or aggregated easily.
- **UPS Implementation**: 
  - `UpsService`: Handles the orchestration of mapping requests, calling the API, and normalizing responses.
  - `UpsAuthService`: Manages OAuth 2.0 token lifecycle (fetch, cache, refresh).

### Error Handling
Errors are normalized into structured `AppError` types (e.g., `ValidationError`, `IntegrationError`, `AuthError`) to provide consistent error responses to the caller, regardless of the underlying carrier's error format.

## 🛠 Tech Stack

- **TypeScript**: For static typing and developer experience.
- **Zod**: For runtime schema validation.
- **Axios**: For HTTP requests.
- **Vitest**: For fast, modern unit and integration testing.
- **Dotenv**: For environment configuration.

## 🔮 Future Improvements

Given more time, I would:
1. **Rate Limiting**: Implement a limiter to respect carrier API quotas.
2. **Resilience**: Add retry logic (with exponential backoff) for transient network errors.
3. **Caching**: Cache rate quotes for identical requests to save costs and latency.
4. **Logging**: Replace `console.log` with a structured logger (e.g., Pino) for better observability.
5. **Multi-Carrier Aggregator**: Create a service that queries multiple carriers in parallel and returns the cheapest/fastest option.