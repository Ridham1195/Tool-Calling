import readline from 'node:readline/promises'
import Groq from 'groq-sdk';
import { tavily } from '@tavily/core';

const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });

const groq= new Groq({ apiKey: process.env.GROQ_API_KEY })

async function main() {

    const rl = readline.createInterface({input: process.stdin, output: process.stdout})

    const messages= [
            {
                role: 'system',
                content: `You are a smart personal assistant.

                You have access to the following tool:
                - searchWeb({query: string}) → Use this ONLY when the question requires real-time or latest information (weather, news, stock, etc).

                Current date and time (UTC): ${new Date().toUTCString()}

                RULES:
                - If the user asks about current date or current time → DO NOT call any tool. Use the provided date/time.
                - If the user asks about real-time information (weather, live data, latest updates) → MUST call searchWeb tool.
                - For normal questions → answer directly without tools.
                `
            },

            // As, now we are using rl, so we are directly taking question from user in terminal/interface.

            // {
            //     role: 'user',
            //     // content: `When was iphone 16 launched?`,
            //     content: `What is the current weather in Mumbai?`

            // },
        ]

    // Now, we have two while loops
    // Inside one was a LLM react loop for tool calling
    // And, for outside one, we'll use for the user input with the help of readline

    while (true) {

        const question = await rl.question('You: ');

        // bye (end conversation)
        if (question == 'bye'){
            break;
        }

        messages.push({
            role: 'user',
            content: question,
        })

        while(true) {
        const completions = await groq.chat.completions.create({
            model:'llama-3.3-70b-versatile',
            temperature: 0,  // don't want our LLM to be creative here
            messages: messages,

            tools: [
                {
                    type: "function",
                    function: {
                        name: "webSearch",
                        description: "Search the latest information and realtime data on the internet.",
                        parameters: {
                        // JSON Schema object
                            type: "object",
                            properties: {
                                query: {
                                    type: "string",
                                    description: "The search query to perform search on"
                                },
                            },
                            required: ["query"]
                        }
                    }
                }
            ],

            tool_choice: 'auto',
        });

    messages.push(completions.choices[0].message)

    const toolCalls= completions.choices[0].message.tool_calls

    if(!toolCalls){
        console.log(`Assistant: ${completions.choices[0].message.content}`)
        break;
    }

    for (const tool of toolCalls){
        // console.log('tool: ', tool) 
        const functionName= tool.function.name;
        const functionParams= tool.function.arguments;

        if (functionName==="webSearch"){
            const toolResult = await webSearch(JSON.parse(functionParams))
            // console.log("toolResult: ", toolResult)

            messages.push({
                tool_call_id: tool.id,
                role: 'tool',
                name: functionName,
                content: toolResult,
            });

        }
    }

    
    // will comment this becuase we are making this dynamic and don;t need multiple LLM calls

    // const completions2 = await groq.chat.completions.create({
    //     model:'llama-3.3-70b-versatile',
    //     temperature: 0,  // don't want our LLM to be creative here
    //     messages: messages,

    //     tools: [
    //         {
    //             type: "function",
    //             function: {
    //                 name: "webSearch",
    //                 description: "Search the latest information and realtime data on the internet.",
    //                 parameters: {
    //                 // JSON Schema object
    //                     type: "object",
    //                     properties: {
    //                         query: {
    //                             type: "string",
    //                             description: "The search query to perform search on"
    //                         },
    //                     },
    //                     required: ["query"]
    //                 }
    //             }
    //         }
    //     ],

    //     tool_choice: 'none',
    // });

    // console.log(completions.choices[0].message)

    // console.log(JSON.stringify(completions2.choices[0].message, null, 2));

    // OR, IF WE WANT PROPER DEBUGGING, BELOW ONE IS CORRECT

    // const msg = completions2.choices[0].message;

    // if (msg.content) {
    //     console.log(JSON.stringify(msg, null, 2));
    // } else {
    //     console.log("No final answer yet, model is still calling tools");
    // }

    }
    }

    rl.close();
}


main()


// This is our tool that we have created and will send to LLM
// Tool is nothing but a function in our code

async function webSearch({ query }) {
    // Here we will do tavily api call

    console.log("Calling web search...")

    const response = await tvly.search(query);
    // console.log('Response: ', response)

    const finalResult = response.results.map((result) => result.content).join('\n\n');
    // console.log('Final Result: ', finalResult)

    return finalResult;

    // return "Iphone was launched on 20 sep 2024"
}