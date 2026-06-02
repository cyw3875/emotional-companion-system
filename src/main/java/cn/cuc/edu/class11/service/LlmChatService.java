package cn.cuc.edu.class11.service;

import cn.cuc.edu.class11.dto.ChatRequest;
import cn.cuc.edu.class11.dto.ChatResponse;
import cn.cuc.edu.class11.entity.ModelConfig;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.apache.http.HttpEntity;
import org.apache.http.HttpResponse;
import org.apache.http.client.config.RequestConfig;
import org.apache.http.client.methods.HttpPost;
import org.apache.http.entity.StringEntity;
import org.apache.http.impl.client.CloseableHttpClient;
import org.apache.http.impl.client.HttpClients;
import org.apache.http.util.EntityUtils;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class LlmChatService {
    private final ModelConfigService modelConfigService;
    private final ObjectMapper objectMapper;
    private final UserRoleRelationshipService userRoleRelationshipService;

    public ChatResponse chat(ChatRequest request) {
        ModelConfig config = modelConfigService.getByUserId(request.getUserId());
        if (config == null) {
            throw new IllegalStateException("请先配置大模型API");
        }

        // 分析用户消息并更新好感度
        analyzeAndProcessAffinity(request);

        String endpoint = buildEndpoint(config.getBaseUrl());
        String systemPrompt = buildSystemPrompt(request.getRoleName(), request.getRolePrompt(), request.getMemories(), request.getUserId());

        try (CloseableHttpClient httpClient = HttpClients.createDefault()) {
            HttpPost httpPost = new HttpPost(endpoint);
            
            // 设置请求头
            httpPost.setHeader("Content-Type", "application/json");
            httpPost.setHeader("Authorization", "Bearer " + config.getApiKey());
            
            // 设置请求体
            Map<String, Object> payload = new HashMap<>();
            payload.put("model", config.getModel());

            List<Map<String, String>> messages = new ArrayList<>();
            messages.add(createMessage("system", systemPrompt));
            messages.add(createMessage("user", request.getContent()));
            payload.put("messages", messages);
            payload.put("temperature", 0.7);

            String body = objectMapper.writeValueAsString(payload);
            StringEntity entity = new StringEntity(body, "UTF-8");
            httpPost.setEntity(entity);
            
            // 配置请求超时
            RequestConfig configReq = RequestConfig.custom()
                    .setConnectTimeout(30000)
                    .setSocketTimeout(60000)
                    .build();
            httpPost.setConfig(configReq);

            // 执行请求
            HttpResponse response = httpClient.execute(httpPost);
            int statusCode = response.getStatusLine().getStatusCode();
            
            if (statusCode < 200 || statusCode >= 300) {
                throw new IllegalStateException("模型调用失败: HTTP " + statusCode);
            }

            HttpEntity responseEntity = response.getEntity();
            String responseBody = EntityUtils.toString(responseEntity, "UTF-8");

            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode contentNode = root.path("choices").path(0).path("message").path("content");
            if (contentNode.isMissingNode() || contentNode.asText().isEmpty()) {
                throw new IllegalStateException("模型返回内容为空");
            }

            return new ChatResponse(contentNode.asText(), config.getModel());
        } catch (IOException e) {
            throw new IllegalStateException("模型调用异常: " + e.getMessage(), e);
        }
    }

    /**
     * 分析用户消息并更新好感度
     */
    private void analyzeAndProcessAffinity(ChatRequest request) {
        String content = request.getContent();
        String roleName = request.getRoleName();
        String userId = request.getUserId();

        // 规则INT-04: 用户消息中性且长度≥15字，好感度 +0.2（每日上限+2）
        if (content.length() >= 15 && isNeutralMessage(content)) {
            userRoleRelationshipService.addNeutralMessageBonus(userId, roleName);
        }
        // 规则INT-02: 用户发送正面情感消息（针对角色），好感度+1
        else if (isPositiveMessage(content)) {
            userRoleRelationshipService.updateAffinity(userId, roleName, 1.0);
        }
        // 规则INT-03: 用户发送负面指责消息，好感度-1
        else if (isNegativeMessage(content)) {
            userRoleRelationshipService.updateAffinity(userId, roleName, -1.0);
        }
    }

    /**
     * 判断是否为正面情感消息
     */
    private boolean isPositiveMessage(String message) {
        String lowerMsg = message.toLowerCase();
        // 正面词汇列表
        String[] positiveKeywords = {"喜欢", "爱", "开心", "高兴", "感谢", "谢谢", "棒", "好", "不错", "优秀", "聪明", "可爱", "温柔", "美好", "幸福", "喜欢你", "爱你"};
        
        for (String keyword : positiveKeywords) {
            if (lowerMsg.contains(keyword.toLowerCase())) {
                return true;
            }
        }
        return false;
    }

    /**
     * 判断是否为负面指责消息
     */
    private boolean isNegativeMessage(String message) {
        String lowerMsg = message.toLowerCase();
        // 负面词汇列表
        String[] negativeKeywords = {"讨厌", "恨", "气死", "烦", "滚", "闭嘴", "傻", "笨", "错", "不好", "糟糕", "垃圾", "恶心", "讨厌你", "走开", "别说了"};
        
        for (String keyword : negativeKeywords) {
            if (lowerMsg.contains(keyword.toLowerCase())) {
                return true;
            }
        }
        return false;
    }

    /**
     * 判断是否为中性消息
     */
    private boolean isNeutralMessage(String message) {
        // 如果既不包含正面也不包含负面关键词，则认为是中性消息
        return !isPositiveMessage(message) && !isNegativeMessage(message);
    }

    private Map<String, String> createMessage(String role, String content) {
        Map<String, String> message = new HashMap<>();
        message.put("role", role);
        message.put("content", content);
        return message;
    }

    private String buildEndpoint(String baseUrl) {
        String normalized = baseUrl == null ? "" : baseUrl.trim();
        if (normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        return normalized + "/chat/completions";
    }

    private String buildSystemPrompt(String roleName, String rolePrompt, String memories, String userId) {
        StringBuilder prompt = new StringBuilder();
        
        String safeRoleName = roleName == null || roleName.isEmpty() ? "陪伴助手" : roleName.trim();
        prompt.append("你是").append(safeRoleName).append("。");
        
        String safePrompt = rolePrompt == null ? "" : rolePrompt.trim();
        if (!safePrompt.isEmpty()) {
            prompt.append("人设描述: ").append(safePrompt).append("。");
        }
        
        // 根据好感度调整语气
        double affinity = userRoleRelationshipService.getAffinity(userId, roleName);
        if (affinity >= 5) {
            prompt.append("你与用户关系很好，可以用更加亲密、温暖的语气交流。");
        } else if (affinity <= -5) {
            prompt.append("你与用户关系较差，语气可能会有些冷淡或疏远。");
        } else if (affinity > 0) {
            prompt.append("你与用户关系较好，保持友好温暖的语气。");
        } else {
            prompt.append("你与用户还在熟悉阶段，保持友善但不过分亲密的语气。");
        }
        
        prompt.append("请保持人设一致并与用户对话。");
        
        String safeMemories = memories == null ? "" : memories.trim();
        if (!safeMemories.isEmpty()) {
            prompt.append("\n\n重要提示：以下是你对用户的了解（请在回复时考虑这些信息）：\n").append(safeMemories);
        }
        
        // 添加好感度相关信息
        prompt.append("\n\n当前用户对你的好感度为: ").append(String.format("%.1f", affinity)).append(" (-10到10，数值越高表示关系越好)");
        
        return prompt.toString();
    }
}