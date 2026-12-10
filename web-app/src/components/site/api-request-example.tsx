"use client";

import { CodeBlock } from "@/components/site/code-block";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function ApiRequestExample({
  curl,
  label = "Request example",
}: {
  curl: string;
  label?: string;
}) {
  return (
    <Tabs defaultValue="curl" className="my-5 min-w-0">
      <p className="mb-2 text-sm font-medium">{label}</p>
      <TabsList aria-label="Choose how to send this request">
        <TabsTrigger value="curl">cURL</TabsTrigger>
        <TabsTrigger value="postman">Postman</TabsTrigger>
      </TabsList>
      <TabsContent value="curl">
        <p className="text-sm text-muted-foreground">Copy and run this command in a terminal.</p>
        <CodeBlock language="bash">{curl}</CodeBlock>
      </TabsContent>
      <TabsContent value="postman">
        <ol className="my-3 list-decimal space-y-1 pl-5 text-sm leading-6">
          <li>Select <strong>Import</strong>, then choose <strong>Raw text</strong>.</li>
          <li>Paste the cURL command below and select <strong>Continue</strong>, then <strong>Import</strong>.</li>
          <li>Send the imported request. Replace placeholder values before sending.</li>
        </ol>
        <CodeBlock language="cURL for Postman">{curl}</CodeBlock>
      </TabsContent>
    </Tabs>
  );
}
