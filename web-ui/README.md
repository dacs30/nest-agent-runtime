# LLM Orchestration Service - Web UI

A modern Next.js interface for testing and interacting with the NestJS LLM Orchestration Service.

## Features

- 💬 **Chat Interface** - Intuitive chat UI for conversing with the orchestration service
- ⚙️ **Advanced Options** - Configure execution, context, models, and response options
- 🎨 **Dark Mode Support** - Seamless dark mode experience
- 📝 **Markdown Rendering** - Rich markdown support for AI responses
- 🔄 **Conversation Management** - Automatic conversation tracking and history

## Quick Start

### Prerequisites

Make sure the backend NestJS service is running on `http://localhost:3000`. If not, start it first:

```bash
# From the root nest-agent-runtime directory
pnpm run start:dev
```

### Running the UI

```bash
# Install dependencies (if not already done)
pnpm install

# Start the development server
pnpm dev
```

The UI will be available at `http://localhost:3001` (or the next available port).

## Usage

### Basic Chat

1. Open the UI in your browser
2. Type your message in the input field at the bottom
3. Press Enter or click "Send"
4. Watch as the AI responds with orchestrated multi-agent reasoning

### Configuring Options

Click the "Show Options" button to access advanced configuration:

#### Execution Options
- **Reasoning Level**: Quick, Balanced, or Deep reasoning
- **Max Steps**: Maximum number of agent steps (1-50)
- **Planning Mode**: None, Simple, Adaptive, or Full planning

#### Context Options
- **Include History**: Enable/disable conversation history
- **History Window**: Number of previous messages to include (1-50)
- **Use Memory**: Enable semantic memory search
- **Use RAG**: Enable Retrieval-Augmented Generation

#### Model Options
- **Preferred Model**: Choose from GPT-4, GPT-3.5, Claude models
- **Temperature**: Control response randomness (0-2)

#### Response Options
- **Format**: Text, Markdown, or JSON
- **Include Steps**: Show intermediate agent steps

### Example Prompts

Try these prompts to see the orchestration in action:

1. **Simple Query**: "Explain quantum computing in simple terms"
2. **Complex Analysis**: "Analyze the pros and cons of remote work and provide a structured report"
3. **Multi-step Task**: "Research the latest trends in AI and summarize the top 3"

## Environment Variables

Create a `.env.local` file to customize the API endpoint:

```env
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_API_PREFIX=/api/v1
```

## Project Structure

```
web-ui/
├── app/
│   ├── page.tsx              # Main page
│   ├── layout.tsx            # Root layout
│   └── globals.css           # Global styles
├── components/
│   ├── chat-interface.tsx    # Main chat component
│   ├── chat-message.tsx      # Message display
│   ├── chat-input.tsx        # Input field
│   └── options-panel.tsx     # Options sidebar
├── lib/
│   ├── api-client.ts         # API client for backend
│   └── types.ts              # TypeScript types
└── public/                   # Static assets
```

## Troubleshooting

### Backend Connection Issues

If you see connection errors:

1. Verify the backend is running on `http://localhost:3000`
2. Check the `.env.local` file has the correct API URL
3. Ensure CORS is enabled in the backend (it should be by default)

### Port Conflicts

If port 3000 or 3001 is already in use, Next.js will automatically use the next available port. Check the terminal output for the actual port.

## License

Same as the parent nest-agent-runtime project.
