package cn.cuc.edu.class11.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChatRequest {
    private String userId;
    private String roleName;
    private String rolePrompt;
    
    private String content;
    
    private String memories;
}
