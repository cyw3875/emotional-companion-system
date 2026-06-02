package cn.cuc.edu.class11.controller;

import cn.cuc.edu.class11.common.Result;
import cn.cuc.edu.class11.dto.ModelConfigDTO;
import cn.cuc.edu.class11.service.ModelConfigService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/model")
@RequiredArgsConstructor
@CrossOrigin
public class ModelConfigController {
    private final ModelConfigService modelConfigService;

    @PostMapping("/config")
    public Result<Void> saveConfig(@RequestBody ModelConfigDTO dto) {
        if (dto == null || isBlank(dto.getUserId()) || isBlank(dto.getBaseUrl())
                || isBlank(dto.getApiKey()) || isBlank(dto.getModel())) {
            return Result.error("配置不完整，请填写用户ID、Base URL、模型名和API Key");
        }

        modelConfigService.saveOrUpdate(
            dto.getUserId().trim(),
            dto.getBaseUrl().trim(),
            dto.getApiKey().trim(),
            dto.getModel().trim()
        );
        return Result.success(null);
    }

    private boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
