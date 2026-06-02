package cn.cuc.edu.class11.controller;

import cn.cuc.edu.class11.common.Result;
import cn.cuc.edu.class11.dto.ChatRequest;
import cn.cuc.edu.class11.dto.ChatResponse;
import cn.cuc.edu.class11.service.LlmChatService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
@CrossOrigin
public class ChatController {
    private final LlmChatService llmChatService;

    @PostMapping("/send")
    public Result<ChatResponse> send(@RequestBody ChatRequest request) {
        try {
            ChatResponse response = llmChatService.chat(request);
            return Result.success(response);
        } catch (Exception e) {
            return Result.error(e.getMessage());
        }
    }
}
